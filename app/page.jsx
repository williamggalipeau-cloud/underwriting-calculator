"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { underwrite } from "@/lib/calculations";
import { generateTestScenario, REMOVED_TEST_ASSETS, TEST_ACQUISITION_DATES, TEST_PREVIOUS_HOLDS } from "@/lib/testScenario";
import DealInputsPanel from "@/components/DealInputs";
import DebtSizingPanel from "@/components/DebtSizing";
import ReturnsAnalysis from "@/components/ReturnsAnalysis";
import SensitivityTables from "@/components/SensitivityTables";
import AssetPicker from "@/components/AssetPicker";
import PipelineDealPicker from "@/components/PipelineDealPicker";
import TenantCreditTab from "@/components/TenantCreditTab";
import { screenerOptions, screenerState, selectedRow } from "@/lib/screenerPicker";
import HomeView from "@/components/Home";
import IcMemoPage from "@/components/IcMemoPage";
import SetupPage from "@/components/SetupPage";
import FileBackupCard from "@/components/FileBackupCard";
import { backupStatus, backupWarning } from "@/lib/fileBackup";
import { PHONE_FIRST_LINE, PHONE_LINK, PHONE_QUERY, PHONE_SENTENCE } from "@/lib/phoneRule";
import { askKey, badgeText, mustAsk, othersOn, presenceState, saveQuestion } from "@/lib/presence";
import { joinPresence } from "@/lib/presenceChannel";
import PhoneOnly, { PhoneRuleBox } from "@/components/PhoneOnly";
import { REPORT_LABEL, hasSampleReport, keepSampleReport, listReports, markReport, reportContext, reportWarning, sampleReport } from "@/lib/problemReports";
import { ProblemReportsCard, ReportProblemBox } from "@/components/ReportProblem";
import Manual from "@/components/Manual";
import { PORTFOLIO_FIRST_TABS, ONE_ASSET_TABS } from "@/lib/tabs";
import AcquisitionDocs from "@/components/AcquisitionDocs";
import { samplePipelineDeals, withSampleModelZip, withSampleZip } from "@/lib/samplePipeline";
import { markDone } from "@/lib/home";
import Dispositions from "@/components/Dispositions";
import Leasing from "@/components/Leasing";
import FundDebt from "@/components/FundDebt";
import PropertyMgmt from "@/components/PropertyMgmt";
import MarketData from "@/components/MarketData";
import { importConstruction, parseInvoices, parseJobs } from "@/lib/construction";
import { addSamplePlans, sampleFundPlanFor } from "@/lib/samplePlans";
import { withSampleEndedLeases } from "@/lib/sampleEndedLeases";
import { addSampleLeasing, withSampleDocProspect, withSampleVacantSince } from "@/lib/sampleLeasing";
import { addSampleMarketAndMarks } from "@/lib/sampleMarket";
import { SAMPLE_SERVICE_FILE, keepSampleServiceWhole, withSampleService } from "@/lib/sampleDataService";
import LogoMark from "@/components/LogoMark";
import FirmMark, { FIRM_FONT } from "@/components/FirmMark";
import SignInGate from "@/components/SignInGate";
import UnderwriterMarket from "@/components/UnderwriterMarket";
import LoanSetup from "@/components/LoanSetup";
import { serviceRentLineFor } from "@/components/ServiceComps";
import { TAGLINE } from "@/lib/logo";
import { addSampleCredit, mergeCreditUpdate } from "@/lib/sampleCredit";
import { DEFAULT_INPUTS, NEW_ASSET_BLANK } from "@/lib/defaultInputs";
import { buildSampleFund, sampleEntities, samplePropertyManager } from "@/lib/sampleFund";
import { withSampleLeaseSteps } from "@/lib/sampleLeaseSteps";
import { withSampleResearch, withSampleResearchExtra } from "@/lib/sampleResearch";
import { withSamplePropertyMgmt } from "@/lib/samplePropertyMgmt";
import { withSampleAssetFacts, withSampleSnda } from "@/lib/sampleAssetFacts";
import { applySampleDocMarks, applySampleDocTerms, sampleFundTermsPatch, withSampleSale, withSampleSaleComps, withSampleTermChanges } from "@/lib/sampleDocTerms";
import { withSample1130 } from "@/lib/sampleCapital";
import { withSampleCapitalJobs } from "@/lib/sampleConstructionLoad";
import { SAMPLE_CONSTRUCTION_AS_OF, SAMPLE_CONSTRUCTION_INVOICES_CSV, SAMPLE_CONSTRUCTION_JOBS_CSV } from "@/lib/sampleConstruction";
import { ACTIVE_SALE_STAGES, makeSale } from "@/lib/dispositions";
import { guardDeals, guardValuations, lockInfo, lockedAssetIds, setLockedAssets, unlockAsset, relockAsset } from "@/lib/soldLock";
import { returnError, withoutReturn } from "@/lib/signIn";
import ChatPanel, { ChatBox } from "@/components/ChatPanel";
import Treasury from "@/components/Treasury";
import ChatSetup from "@/components/ChatSetup";
import { chatGate } from "@/lib/chatClient";
import { adminNames, can, isAdminRole, roleOf, roleWord, roleLabel } from "@/lib/roles";
import { EMPTY_WORKFLOWS, homeItems, runChecks, workflowsOf } from "@/lib/workflows";
import SetupWorkflows from "@/components/SetupWorkflows";
import { withSampleWorkflows } from "@/lib/sampleWorkflows";
import WorkflowCard, { Record as WorkflowRecord } from "@/components/WorkflowCard";
import { libraryRows } from "@/lib/docLibrary";
import { listLeases } from "@/lib/leaseDocs";
const SIGN_IN_AGAIN = "baywise-sign-in-again";
import SoldLockBar from "@/components/SoldLockBar";
import MemoFiles from "@/components/MemoFiles";
import IcMemosTab from "@/components/IcMemosTab";
import { memoFiles } from "@/lib/icMemoFiles";
import { reportFiles } from "@/lib/reportFiles";
import ReportFiles from "@/components/ReportFiles";
import { withSampleLockHistory } from "@/lib/sampleSoldLock";
import { withSampleValueMethod } from "@/lib/sampleValueMethod";
import { withSampleRefinance } from "@/lib/sampleRefinance";
import Leases from "@/components/Leases";
import Documents from "@/components/Documents";
import SellHold from "@/components/SellHold";
import DispositionCandidates from "@/components/DispositionCandidates";
import { withLocation } from "@/lib/assetLocations";
import { MTM_MODEL, mtmIndex, toRentRollNOI, withMarkToMarket } from "@/lib/sampleRentRolls";
import { withSicCodes } from "@/lib/sicCodes";
import UnitRoll, { newUnit } from "@/components/UnitRoll";
import FundAnalysis from "@/components/FundAnalysis";
import StressTest from "@/components/StressTest";
import QuickUnderwrite from "@/components/QuickUnderwrite";
import CashFlowAnalysis from "@/components/CashFlowAnalysis";
import { DEFAULT_COMPS_STATE } from "@/components/SalesComps";
import Research from "@/components/Research";
import GpEconomics from "@/components/GpEconomics";
import FirmEconomics from "@/components/FirmEconomics";
import GpPartners from "@/components/GpPartners";
import SubTabs from "@/components/SubTabs";
import HowThisWorks from "@/components/HowThisWorks";
import { watchTableHints } from "@/lib/tableHints";
import Benchmarking from "@/components/Benchmarking";
import FundNav from "@/components/FundNav";
import FundPlan from "@/components/FundPlan";
import DistributionAnalysis from "@/components/DistributionAnalysis";
import Reports from "@/components/Reports";
import AssetMedia from "@/components/AssetMedia";
import { FundUwTable } from "@/components/UwVsActual";
import { fundOptionLabel, fundType } from "@/lib/fundTypes";
import Valuations from "@/components/Valuations";
import AssetSummary from "@/components/AssetSummary";
import { QUICK_DEFAULTS, capEngineFields, capSettingsFor, capSettingsFromModel, toMainInputs } from "@/lib/quickUnderwrite";
import { exitCapStart, noiGrowthStart, quickDefaultsFor } from "@/lib/dealDefaults";
import { withSampleMedia } from "@/lib/sampleMedia";
import { ACTIVE_STAGES as PIPELINE_ACTIVE, EMPTY_PIPELINE, makePipelineDeal, toQuickInputs } from "@/lib/pipeline";
import { EMPTY_GP_PARTNERS, addPartner, applyAgreements, gpPartnersOf, mergeGpPartners, removeAgreement, saveAgreement } from "@/lib/gpPartners";
import Pipeline from "@/components/Pipeline";
import ClosingCalendar from "@/components/ClosingCalendar";
import { makeEvent, withSampleEvent, withSampleMilestones, withSampleSaleEvent, withSampleSaleMilestones, withSampleSaleStartMoved } from "@/lib/closingCalendar";
import { withUnderwrittenRentRoll } from "@/lib/underwriterHandover";
import { withSampleRecourse } from "@/lib/sampleLoans";
import { withSampleDetail, withSamplePart2, withSamplePropertyFacts } from "@/lib/sampleUnderwriterDetail";
import FundImpact from "@/components/FundImpact";
import FundSummary from "@/components/FundSummary";
import { entityDates } from "@/lib/fundSummary";
import ScreenerFundImpact, { ScreenerPicker, ScreenerRowCard } from "@/components/ScreenerFundImpact";
import { revertRoot, revertCheck, applyRevert, restoreAsOf, recentlyDeleted, revertLabel } from "@/lib/revert";
import { ALL_FUNDS, workingOnOptions, validWorkingOn, scopeDeals, scopeFunds, scopeOpenDeals, scopeLabel } from "@/lib/workingOn";
import { isPipeline } from "@/lib/fundImpact";
import { withSampleComps } from "@/lib/sampleComps";
import { withRiskTestData } from "@/lib/sampleRiskData";
import { TAB_GROUPS, TABS, DEAL_TABS, ALL_TABS } from "@/lib/tabs";
import SideMenu from "@/components/SideMenu";
import { usDate } from "@/lib/format";
import FunctionHome from "@/components/FunctionHome";
import { functionHomeId, functionOfPage, functionOfTab, isFunctionHome, functionOfHome } from "@/lib/navHome";
import { sampleFundData, samplePipelineCandidate, withSampleBenchmarks, withSampleCapitalRecord, SAMPLE_IMPACT_PIPELINE_ID } from "@/lib/sampleFundData";
import { withSampleSoldAsClosed, withSampleWithdrawnSale } from "@/lib/sampleSales";
import { isSampleVentureDeal, sampleVenturesToAdd, withSampleCommitments, withSampleMoveOut, withSampleSetupTerms, withSampleVentureFacts, SAMPLE_VENTURE_NAMES } from "@/lib/sampleVentures";
import { withSampleTenantInsurance } from "@/lib/sampleTenantInsurance";
import { sampleVentureFundData, sampleVenturePlan, sampleVenturesFull, withSampleVentureData } from "@/lib/sampleVentureData";
import { withSampleForwardExit, withSampleLoadAssets, withSampleLoadMarket, withSampleLoadPipeline, withSampleVintageRows, refreshSampleActuals, refreshSampleClosedSale, refreshSampleFundRecords, refreshSamplePlan, withoutSampleRecords } from "@/lib/sampleRefresh";
import { buildSampleDeals, currentSampleDate, currentSampleHold, sampleUnitCount, snapshotDeal, withSizingConstraints, SAMPLE_FUND_NAME, OLD_SAMPLE_FUND_NAME, SAMPLE_FUND_COMMITMENTS, SAMPLE_FUND_FEE_TERMS, SAMPLE_DATA_VERSION, withSampleCmFeeBasis } from "@/lib/samplePortfolio";
import { DEFAULT_CURVE } from "@/lib/forwardCurve";
import { anchorCurveToLive, fetchNyFedRates } from "@/lib/nyfed";
import { DEFAULT_FUND_TERMS, downloadBlob, parseCSV } from "@/lib/fundTerms";
import { fundNameResolver, mergeFundTerms, withCanonicalFund } from "@/lib/fundNames";
import { portfolioAssets, assetCountText } from "@/lib/portfolioAssets";
import { appendChanges, auditSnapshot, BULK_LIMIT, diffWorkspace, linesToSend } from "@/lib/audit";
import { applyExecutedCap } from "@/lib/dealDocApply";
import { dealFileLink, listDealDocs } from "@/lib/dealDocs";
import LoanAgreementPanel from "@/components/LoanAgreement";
import LoanRecourse from "@/components/LoanRecourse";
import Delinquency, { DelinquencySummary } from "@/components/Delinquency";
import RentDelinquency from "@/components/RentDelinquency";
import { withSampleDelinquencyWork } from "@/lib/sampleDelinquency";
import BusinessPlan, { BudgetVsActualSummary } from "@/components/BusinessPlan";
import { aggregate as aggregateDelinquency } from "@/lib/delinquency";
import CloudPanel from "@/components/CloudPanel";
import {
  REQUIRE_SIGN_IN,
  claimInvites,
  fetchAudit,
  getSession,
  onAuthChange,
  saveWorkingOn,
  signOut,
  supabase,
  listMembers,
} from "@/lib/cloud";
import ChangeLog from "@/components/ChangeLog";
import { APP_VERSION, RELEASE_DATE, versionLabel } from "@/lib/version";
import FundTermsEditor from "@/components/FundTermsEditor";
import WorkflowDocs from "@/components/WorkflowDocs";
import MarketCheck from "@/components/MarketCheck";
import { flagsOf, marketCheck } from "@/lib/marketCheck";
import { clearLegacyBrowserData, clearLegacyExtras, isWorkspace } from "@/lib/workspace";
import { FIGURE_DEFS, firmSummary, fmtAum } from "@/lib/enterprise";
import { applyRecord, dataFromRecords, loadFirm, loadRecord, loadRecords, mergeData, recId, recordItems, resetSaveBrake, sameData, savableRecords, saveRecords, subscribeRecords } from "@/lib/records";
import { todayLocalISO } from "@/lib/today";

import { afterConvert, applySwap, assignFund, underwritingCards, convertOptions, convertPlan, copyUnderwritingDeal, currentUnderwriting, fundOfDeal, liveUnderwritings, modelInAction, savedAt, underwritingFor, underwritingsOf, withUnderwriting } from "@/lib/pipelineUnderwritings";
import UnderwritingBar, { ConvertDialog } from "@/components/UnderwritingBar";
import { SAMPLE_EXIT_CAP_PCT, sampleUnderwritingPlan, sampleUwId, withSampleExitCap } from "@/lib/samplePipelineUw";
import { withSampleKeyTerms, withSampleMemoRow, withSampleSaleMemo, withSampleSic } from "@/lib/sampleMemos";
// The firm's data is saved record by record (phase Q) this many seconds after
// the last change: every 2 minutes (user, 11/25, 1.1.6; it was about 1 second).
// Save changes saves at once, leaving a tab or page asks first, hiding or
// closing the browser tab saves, and the browser warns before closing with
// unsaved edits. Automated browser tests (navigator.webdriver) keep a
// 1-second delay so they don't wait 2 minutes for each save.
const RECORD_SAVE_SECONDS = typeof navigator !== "undefined" && navigator.webdriver ? 1 : 120;
// 1.1.36: a browser test can set the delay itself (window.__baywiseSaveSeconds),
// to leave time to act on unsaved changes or to run the real 2 minutes on a
// test clock. It is read when a save is scheduled; real users never set it.
const recordSaveSeconds = () => (typeof window !== "undefined" && Number(window.__baywiseSaveSeconds) > 0 ? Number(window.__baywiseSaveSeconds) : RECORD_SAVE_SECONDS);
// The asset on screen is per person and per browser, not firm data.
const ACTIVE_DEAL_KEY = "baywise:activeDealId";

// 1.1.36: the old one-file save mode (the whole firm as one document, saved
// 20 seconds after an edit) is gone. No firm can reach it: the database has
// refused it for a firm saved record by record since 1.1.31.
// 1.1.31: the Hold Period is stored as whole years, at least 1. An emptied
// or zero field used to be stored as 0, which stopped the screen.
const safeHold = (inp) => {
  if (!inp || typeof inp !== "object") return inp;
  const h = Math.max(1, Math.round(Number(inp.holdPeriodYears) || 0) || 1);
  return h === inp.holdPeriodYears ? inp : { ...inp, holdPeriodYears: h };
};
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Brings a saved deal up to date: fills settings added since it was saved
// with their defaults, moves sample assets off old default acquisition
// dates and hold periods, and re-maps linked deals onto the full model.
function migrateSavedDeal(d) {
  d = withTestDate(d);
  if (!d.quick) return d;
  const quick = { ...QUICK_DEFAULTS, ...d.quick };
  quick.acquisitionDate = currentSampleDate(d.id, quick.acquisitionDate);
  quick.holdYears = currentSampleHold(d.id, quick.holdYears);
  let inputs = d.inputs?.acquisitionDate ? { ...d.inputs, acquisitionDate: currentSampleDate(d.id, d.inputs.acquisitionDate) } : d.inputs;
  if (inputs?.holdPeriodYears != null) inputs = { ...inputs, holdPeriodYears: currentSampleHold(d.id, inputs.holdPeriodYears) };
  // Sample assets saved with the generic 20-unit default get their own count.
  if (inputs && sampleUnitCount(d.id) && inputs.unitCount === 20 && !(inputs.units ?? []).length) inputs = { ...inputs, unitCount: sampleUnitCount(d.id) };
  return { ...d, quick, inputs: d.linked ? toMainInputs(quick, inputs) : inputs };
}

// Test scenario deals saved before they had acquisition dates, or with the
// old 5–8 year holds (past Fund I's term), get the current date and 4-year
// hold. Saved snapshots are re-run so their cash flows match.
function withTestDate(d) {
  if (d?.inputs && withLocation(d.inputs) !== d.inputs) d = { ...d, inputs: withLocation(d.inputs) };
  const name = d?.inputs?.propertyName;
  if (!TEST_ACQUISITION_DATES[name] || !String(d.id).startsWith("test-")) return d;
  let inputs = d.inputs;
  if (!inputs.acquisitionDate) inputs = { ...inputs, acquisitionDate: TEST_ACQUISITION_DATES[name] };
  if (inputs.holdPeriodYears === TEST_PREVIOUS_HOLDS[name]) inputs = { ...inputs, holdPeriodYears: 4 };
  if (inputs === d.inputs) return d;
  return d.irrFlows ? { ...d, ...snapshotDeal(inputs, d.id) } : { ...d, inputs };
}

// Loads a saved workspace's deals, saved deals and funds with one spelling
// per fund: the old sample fund name ("Light Industrial Fund I") and any
// spelling that differs only in capitals or spaces join the same fund, and
// fund terms saved under those spellings are merged.
function normalizeWorkspaceFunds(saved) {
  const deals = saved.deals.map(migrateSavedDeal);
  const savedDeals = (Array.isArray(saved.savedDeals) ? saved.savedDeals : []).map(withTestDate);
  const funds = saved.funds && typeof saved.funds === "object" ? saved.funds : initialFunds();
  const resolve = fundNameResolver(funds, deals, savedDeals);
  let out = {
    deals: deals.map((d) => withCanonicalFund(d, resolve)),
    savedDeals: savedDeals.map((d) => withCanonicalFund(d, resolve)),
    funds: mergeFundTerms(funds, resolve),
  };
  // Model Fund I moved its 1.5% fee from each asset to the fund: once per
  // workspace, set the fund fee terms and remove the asset-level AM fee.
  const sample = out.funds[SAMPLE_FUND_NAME];
  if (sample && sample.feeModel !== SAMPLE_FUND_FEE_TERMS.feeModel) {
    const inFund = (d) => d.inputs?.fundName === SAMPLE_FUND_NAME;
    const noAmFee = (inputs) => ({ ...inputs, amFeeItems: (inputs.amFeeItems ?? []).filter((x) => x.id !== "quick-am-fee") });
    out = {
      funds: { ...out.funds, [SAMPLE_FUND_NAME]: { ...sample, ...SAMPLE_FUND_FEE_TERMS } },
      deals: out.deals.map((d) => {
        if (!inFund(d)) return d;
        if (d.quick) {
          const quick = { ...d.quick, amFeePct: 0 };
          return { ...d, quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : noAmFee(d.inputs) };
        }
        return { ...d, inputs: noAmFee(d.inputs) };
      }),
      savedDeals: out.savedDeals.map((d) =>
        inFund(d) && (d.inputs.amFeeItems ?? []).some((x) => x.id === "quick-am-fee") ? { ...d, ...snapshotDeal(noAmFee(d.inputs), d.id) } : d
      ),
    };
  }
  // Assets removed from the sample and test data leave Model Fund I (once per
  // workspace).
  const fundT = out.funds[SAMPLE_FUND_NAME];
  if (fundT && fundT.testDataModel !== TEST_DATA_MODEL) {
    const removed = (d) => d.inputs?.fundName === SAMPLE_FUND_NAME && REMOVED_SAMPLE_ASSETS.includes(d.inputs?.propertyName);
    const left = out.deals.filter((d) => !removed(d));
    out = {
      funds: { ...out.funds, [SAMPLE_FUND_NAME]: { ...fundT, testDataModel: TEST_DATA_MODEL } },
      deals: left.length ? left : [linkedDeal()],
      savedDeals: out.savedDeals.filter((d) => !removed(d)),
    };
  }
  // Model Fund I runs on rent-roll NOI (once per workspace): direct-NOI
  // assets are unlinked from Quick Underwrite and their rent rolls calibrated
  // so year-1 NOI matches what they had. Runs after the rent rolls exist.
  const runNoi = (o) => {
    const f = o.funds[SAMPLE_FUND_NAME];
    if (!f || f.noiModel === NOI_MODEL) return o;
    const inFund = (d) => d.inputs?.fundName === SAMPLE_FUND_NAME && d.inputs?.noiOverrideEnabled && (d.inputs.units ?? []).length;
    const conv = (inputs) => {
      const c = underwrite(inputs).annualCashFlows;
      return toRentRollNOI(inputs, { y1: c[0]?.noi ?? 0, exit: c[c.length - 1]?.noi ?? 0 }, mtmIndex(inputs.propertyName), underwrite);
    };
    return {
      funds: { ...o.funds, [SAMPLE_FUND_NAME]: { ...f, noiModel: NOI_MODEL } },
      deals: o.deals.map((d) => (inFund(d) ? { ...d, linked: false, inputs: conv(d.inputs) } : d)),
      savedDeals: o.savedDeals.map((d) => (inFund(d) ? { ...d, ...snapshotDeal(conv(d.inputs), d.id) } : d)),
    };
  };
  // Model Fund I rent rolls: every asset gets a rent roll with market rent
  // 20–40% above in-place (once per workspace).
  const fundNow = out.funds[SAMPLE_FUND_NAME];
  if (fundNow && fundNow.rentRollModel !== MTM_MODEL) {
    const inFund = (d) => d.inputs?.fundName === SAMPLE_FUND_NAME;
    const mtm = (inputs) => withMarkToMarket(inputs, mtmIndex(inputs.propertyName));
    out = {
      funds: { ...out.funds, [SAMPLE_FUND_NAME]: { ...fundNow, rentRollModel: MTM_MODEL } },
      deals: out.deals.map((d) => (inFund(d) ? { ...d, inputs: mtm(d.inputs) } : d)),
      savedDeals: out.savedDeals.map((d) => (inFund(d) ? { ...d, ...snapshotDeal(mtm(d.inputs), d.id) } : d)),
    };
  }
  return runSic(runNoi(out));
}

// Tenant SIC codes (once per workspace): generic sample tenants ("Tenant
// 001") get a fictional business, and every tenant with a business and no
// SIC code gets the suggested code. Applies to every deal in the workspace.
function runSic(o) {
  return runSizing(runSicCodes(o));
}

// Loan sizing tests (once per workspace): every Model Fund I asset sizes its
// loan on the lesser of LTV, 1.25x DSCR, 75% LTC and an 8% debt yield
// (values already entered are kept).
function runSizing(o) {
  const f = o.funds[SAMPLE_FUND_NAME];
  if (!f || f.sizingModel === SIZING_MODEL) return o;
  const inFund = (d) => d.inputs?.fundName === SAMPLE_FUND_NAME;
  return {
    funds: { ...o.funds, [SAMPLE_FUND_NAME]: { ...f, sizingModel: SIZING_MODEL } },
    deals: o.deals.map((d) => (inFund(d) ? { ...d, inputs: withSizingConstraints(d.inputs) } : d)),
    savedDeals: o.savedDeals.map((d) => (inFund(d) ? { ...d, ...snapshotDeal(withSizingConstraints(d.inputs), d.id) } : d)),
  };
}

function runSicCodes(o) {
  const f = o.funds[SAMPLE_FUND_NAME];
  if (!f || f.sicModel === SIC_MODEL) return o;
  const has = (d) => (d.inputs?.units ?? []).length > 0;
  const sic = (inputs) => ({ ...inputs, units: withSicCodes(inputs.units, mtmIndex(inputs.propertyName)) });
  return {
    funds: { ...o.funds, [SAMPLE_FUND_NAME]: { ...f, sicModel: SIC_MODEL } },
    deals: o.deals.map((d) => (has(d) ? { ...d, inputs: sic(d.inputs) } : d)),
    savedDeals: o.savedDeals.map((d) => (has(d) ? { ...d, ...snapshotDeal(sic(d.inputs), d.id) } : d)),
  };
}

function initialFunds() {
  return { [SAMPLE_FUND_NAME]: { ...DEFAULT_FUND_TERMS, name: SAMPLE_FUND_NAME, targetEquity: SAMPLE_FUND_COMMITMENTS, ...SAMPLE_FUND_FEE_TERMS, rentRollModel: MTM_MODEL, testDataModel: TEST_DATA_MODEL, noiModel: NOI_MODEL, sicModel: SIC_MODEL, sizingModel: SIZING_MODEL } };
}

function fmtISODate(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${m}/${d}/${y}`;
}



// A blank working deal (not in a fund) for when no deals are left open,
// on rent-roll NOI like every new deal.
function linkedDeal(id = "deal-1") {
  return { id, inputs: { ...DEFAULT_INPUTS, propertyName: "New Deal", fundName: "" } };
}

// Assets removed from Model Fund I's sample and test data.
const REMOVED_SAMPLE_ASSETS = ["Light Industrial (30k SF)", ...REMOVED_TEST_ASSETS];
const TEST_DATA_MODEL = "v2";
const NOI_MODEL = "rentroll-v1";
const SIC_MODEL = "sic-v1";
const SIZING_MODEL = "lsc-v1";

// The app opens with a live fund: the nine sample assets, all editable
// deals in Model Fund I.
function initialDeals() {
  return buildSampleDeals(DEFAULT_INPUTS);
}

function newDeal(overrides = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    inputs: { ...DEFAULT_INPUTS, propertyName: "New Deal", ...overrides },
  };
}

export default function Home() {
  const [deals, setDealsRaw] = useState(initialDeals);
  const [activeDealId, setActiveDealIdRaw] = useState("sample-deal-1");
  // 1.3.2 (agreed 12/3: a page that shows one asset "asks 'Choose an asset' ... never picking one quietly"): the asset
  // the person chose themselves. Opening the firm's data, a change of portfolio and a removed asset move the open
  // asset without anyone choosing it (setActiveDealIdRaw); every other change is the person's own.
  const [pickedDealId, setPickedDealId] = useState(null);
  const setActiveDealId = (id) => { setActiveDealIdRaw(id); if (typeof id === "string") setPickedDealId(id); };
  const [activeTab, setActiveTab] = useState("home"); // the app opens on Home (phase Z)
  // The function area whose tabs show (null: the active tab's area).
  const [openArea, setOpenArea] = useState(null);
  useEffect(() => { setOpenArea(null); }, [activeTab]);
  const [savedDeals, setSavedDealsRaw] = useState([]);
  // Fund terms by fund name (timeline, waterfall, fee).
  const [funds, setFundsRaw] = useState(initialFunds);
  const [fundEditor, setFundEditor] = useState(null); // null | { mode: "new" } | { mode: "edit", name }
  const [comps, setCompsRaw] = useState(DEFAULT_COMPS_STATE);
  // 1.3.3.5.1: a deal not underwritten yet starts from the firm's market data for its market (lib/dealDefaults.js).
  const quickBase = (d) => quickDefaultsFor(comps?.market ?? null, d?.inputs?.submarketId ?? null);
  const [pipeline, setPipelineRaw] = useState(EMPTY_PIPELINE);
  const [gpPartners, setGpPartnersRaw] = useState(EMPTY_GP_PARTNERS); // 1.1.10: Finance → GP Partners
  const [workflows, setWorkflowsRaw] = useState(EMPTY_WORKFLOWS); // 1.3.1: Setup → Workflows, and the workflows in use
  const mainRef = useRef(null);
  const notesThrough = useRef(null); // 1.1.36: the newest change-log note already sent with a save
  const firstUnsavedAt = useRef(null); // 1.1.12: when the oldest unsaved edit was made
  const [navOpen, setNavOpen] = useState(false); // 1.1.11: the phone Menu
  // 1.3.2: the menu is a column on a wide window and a drawer behind ☰ on a narrow one. Known only in the browser.
  const [isWide, setIsWide] = useState(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const set = () => setIsWide(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  // 1.3.3, the phone rule (lib/phoneRule.js): a phone is a screen under 640 wide. Known only in the browser.
  const [onPhone, setOnPhone] = useState(null);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY);
    const set = () => setOnPhone(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  const [phoneRuleOpen, setPhoneRuleOpen] = useState(false); // "What you can do on a phone"
  // The line shown the first time Baywise opens on a phone; Dismiss is remembered in this browser.
  const [phoneFirst, setPhoneFirst] = useState(false);
  useEffect(() => { try { setPhoneFirst(onPhone === true && localStorage.getItem("baywise-phone-line") !== "seen"); } catch { setPhoneFirst(onPhone === true); } }, [onPhone]);
  const dismissPhoneFirst = () => { setPhoneFirst(false); try { localStorage.setItem("baywise-phone-line", "seen"); } catch { /* shown again next time */ } };
  // The person can hide the menu on a computer; Baywise remembers the choice in this browser.
  const [menuHidden, setMenuHidden] = useState(false);
  useEffect(() => { try { setMenuHidden(localStorage.getItem("baywise-menu-hidden") === "1"); } catch { /* storage is off */ } }, []);
  const setMenuHiddenSaved = (v) => { setMenuHidden(v); try { localStorage.setItem("baywise-menu-hidden", v ? "1" : "0"); } catch { /* storage is off */ } };
  const [pickerHelp, setPickerHelp] = useState(false);
  const [leaveAsk, setLeaveAsk] = useState(null); // 1.1.12: { where, resolve } while the unsaved-changes dialog is open // 1.1.11: Portfolio Return's "On this page" index
  // "Working on" fund picker (11/23): a filter; "" = All funds. Remembered on
  // the person's sign-in (or this browser when signed out).
  const [workingOn, setWorkingOnRaw] = useState(ALL_FUNDS);
  // Fair value marks: { [dealId]: { [quarterEndISO]: { value, source, appraiser, capRate, capex, notes } } }
  const [valuations, setValuationsRaw] = useState({});
  // Change log (lib/audit): entries saved with the workspace. Signed-in users
  // are recorded by email; the typed name is kept in memory only.
  const [auditLog, setAuditLog] = useState([]);
  const [auditUser, setAuditUser] = useState("");
  const auditBaseline = useRef(null); // last tracked snapshot (null = take a new baseline)
  const auditNote = useRef(null); // bulk action to record instead of field-by-field changes
  const auditLogRef = useRef(auditLog);
  useEffect(() => {
    auditLogRef.current = auditLog;
  });
  function changeAuditUser(name) {
    setAuditUser(name);
  }
  // Records a bulk action (import, reset, …) as one log entry: the next save
  // logs this note and takes a new baseline.
  function noteAudit(note) {
    auditNote.current = note;
  }
  // Changes made by applying a lease abstract: logged field by field with
  // their source instead of as one rent roll change.
  const auditSource = useRef(null); // { label, entries: [{ area, item, field, path, from, to }] } (full workspace paths)
  const hydrated = useRef(false);
  const importRef = useRef(null);
  const [importMsg, setImportMsg] = useState(null); // { ok, text }
  // Database (Supabase): signed-in session and the open workspace. The
  // database is the only place the workspace is saved.
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false); // 1.2.24: the first look at who is signed in has finished (the sign-in screen waits for it)
  const [dbLink, setDbLink] = useState(null); // { id, name, version, role, savedAt, dirty, error, conflict }
  // 1.3.1: the firm's people (email and role), for the reason beside a button only an Admin can use and for naming approvers.
  const [firmMembers, setFirmMembers] = useState([]);
  // 1.3.1.2: the backup of uploaded files, as an Admin of the firm sees it (null: not set up, or not an Admin).
  const [fileBackup, setFileBackup] = useState(null);
  useEffect(() => {
    if (!dbLink?.id) { setFirmMembers([]); return; }
    let on = true;
    listMembers(dbLink.id).then((r) => on && setFirmMembers(r.members)).catch(() => {});
    return () => { on = false; };
  }, [dbLink?.id]);
  // 1.3.1: four roles (lib/roles.js). Signed out there is no firm, only this browser, so everything is allowed there.
  const appRole = !session ? "developer" : dbLink?.id ? roleOf(dbLink) : "viewer";
  const canNewPortfolio = can(appRole, "portfolio");
  const adminOnlyReason = (what) => `Only an Admin can ${what}.${adminNames(firmMembers) ? ` Your Admin${firmMembers.filter((m) => m.role === "owner").length === 1 ? " is" : "s are"} ${adminNames(firmMembers)}.` : ""}`;
  const [cloudOpen, setCloudOpen] = useState(false);
  // True after a "Forgot password?" link is opened: the panel asks for a new password.
  const [pwRecovery, setPwRecovery] = useState(false);
  const [signInProblem, setSignInProblem] = useState("");
  const [dbLog, setDbLog] = useState(null);
  const [deletedRows, setDeletedRows] = useState([]); // firm_records marked deleted (Recently deleted)
  const [ready, setReady] = useState(false); // first load finished
  const dbBaseline = useRef(null); // snapshot at the last database save/open ("pending" = take on next save)
  const dbLinkRef = useRef(null);
  const dbSaving = useRef(false);
  useEffect(() => {
    dbLinkRef.current = dbLink;
  });
  const editorName = session?.user?.email || auditUser;
  const latestData = useRef(null); // latest workspace snapshot to save
  const dbTimer = useRef(null); // pending save after the last edit
  // Phase Q: the saved version of every record (Map recId → { kind, key, sort,
  // data, deleted, version }); what differs from it is saved.
  const recBase = useRef(new Map());
  const importedRef = useRef(undefined); // the old app's version already imported (kept in the settings record)
  const [recordNotice, setRecordNotice] = useState(null); // "X was changed by …; reloaded"
  const activeDealIdRef = useRef(null);
  useEffect(() => {
    activeDealIdRef.current = activeDealId;
  });
  // Quick Underwrite inputs live on each deal. When a deal is linked, every
  // change is mapped onto its full-model inputs so all tabs stay in sync.
  // 1.1.35: a pipeline deal's underwriting carries the day it was last changed.
  const uwStamp = (d) => (d.pipelineId && !d.inputs?.fundName?.trim() ? { uwAt: todayLocalISO() } : {});
  function setQuick(updater) {
    if (!requireEdit()) return;
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== activeDealId) return d;
        const current = d.quick ?? quickBase(d);
        const quick = typeof updater === "function" ? updater(current) : updater;
        return { ...d, ...uwStamp(d), quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : d.inputs };
      })
    );
  }

  // Rate cap settings (Debt tab). They live with the deal's quick settings;
  // linked deals re-map as usual, and unlinked deals get the cap fields
  // priced on their own loan, hold, spread and acquisition date.
  function setCap(patch) {
    if (!requireEdit()) return;
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== activeDealId) return d;
        if (d.linked) { const quick = { ...(d.quick ?? quickBase(d)), ...patch }; return { ...d, quick, inputs: toMainInputs(quick, d.inputs) }; }
        const loan = underwrite(d.inputs).debt.loanAmount;
        // 1.3.3.5.1: the first edit of a cap typed in the asset model starts from that cap, not from the defaults.
        const quick = { ...(d.quick ?? { ...quickBase(d), ...(capSettingsFromModel(d.inputs, loan) ?? {}) }), ...patch };
        // Executed caps (applied confirmations) keep their actual terms.
        const modeled = { ...d.inputs, ...capEngineFields(capSettingsFor(quick, d.inputs, loan), loan) };
        return { ...d, quick, inputs: (d.inputs.executedCaps ?? []).reduce(applyExecutedCap, modeled) };
      })
    );
  }

  // ── Forward curve + live NY Fed rates ──
  // baseCurve: the Pensford curve (built-in snapshot or latest import).
  // When anchoring is on and live rates are in, deals use the curve shifted
  // in parallel so it starts at today's NY Fed 30-day average SOFR.
  const [baseCurve, setBaseCurveRaw] = useState(DEFAULT_CURVE);
  const baseCurveRef = useRef(DEFAULT_CURVE);
  baseCurveRef.current = baseCurve;
  const [anchorToLive, setAnchorToLiveRaw] = useState(true);
  // Sign-in required to change data (lib/cloud REQUIRE_SIGN_IN): every data
  // edit goes through these guarded setters, which do nothing while the app
  // is view-only. System updates (restoring the saved workspace, anchoring
  // the curve to live SOFR, opening a database workspace) use the raw ones.
  const lockedRef = useRef(true);
  // 1.3.3: on a phone nothing a person does changes data, except what the phone rule allows (a workflow step, an
  // approval, marking an action done), which never passes requireEdit. The app's own updates (the sample load) do.
  const phoneRef = useRef(false);
  const systemRef = useRef(false);
  const [lockHint, setLockHint] = useState(0);
  const actRef = useRef(false);
  // What the phone rule allows a person to change (a workflow step, an approval, an action marked done) runs inside phoneAct.
  const phoneAct = (fn) => { actRef.current = true; try { return fn(); } finally { actRef.current = false; } };
  const guarded = (raw) => (u) => {
    if (lockedRef.current || (phoneRef.current && !systemRef.current && !actRef.current)) {
      if (phoneRef.current && typeof window !== "undefined") window.__baywisePhoneRefused = (window.__baywisePhoneRefused ?? 0) + 1; // read by the browser tests
      setLockHint(Date.now());
      return;
    }
    raw(u);
  };
  // Returns false (and flashes the view-only banner) when edits aren't allowed.
  const requireEdit = () => {
    if (!lockedRef.current && (!phoneRef.current || systemRef.current)) return true;
    setLockHint(Date.now());
    return false;
  };
  // 1.2.7: a sold asset is locked. Every change a person makes to the assets
  // passes lib/soldLock.js guardDeals, which puts back what a lock covers.
  // The sample load and clearing sample data use setDealsOpen (the sample
  // material is the app's own, not a person's change).
  const setDealsOpen = guarded(setDealsRaw);
  const dealsNow = useRef(deals);
  dealsNow.current = deals;
  const [soldBlocked, setSoldBlocked] = useState(0); // when a change was last turned away by a sold asset's lock
  useEffect(() => { setSoldBlocked(0); }, [activeDealId, activeTab]);
  const setDeals = guarded((u) => {
    // Tell the person when the lock turned their change away (the bar says so).
    const asked = typeof u === "function" ? u(dealsNow.current) : u;
    if (guardDeals(dealsNow.current, asked) !== asked) setSoldBlocked(Date.now());
    setDealsRaw((prev) => guardDeals(prev, typeof u === "function" ? u(prev) : u));
  });
  const setSavedDeals = guarded(setSavedDealsRaw);
  const setFunds = guarded(setFundsRaw);
  const setComps = guarded(setCompsRaw);
  const setPipeline = guarded(setPipelineRaw);
  const setGpPartners = guarded(setGpPartnersRaw);
  const setWorkflows = guarded(setWorkflowsRaw);
  const setValuations = guarded(setValuationsRaw);
  // 1.2.20: a sold asset's valuations are locked too. A person's change to the marks passes guardValuations, which
  // puts a locked asset's marks back; the sample load keeps using setValuations (the sample material is the app's own).
  const setValuationsByPerson = guarded((u) => setValuationsRaw((prev) => {
    const asked = typeof u === "function" ? u(prev) : u, kept = guardValuations(prev, asked, dealsNow.current);
    if (kept !== asked) setTimeout(() => setSoldBlocked(Date.now()), 0);
    return kept;
  }));
  // … and so are its files and lease documents: the functions that add or delete them ask lib/soldLock.js.
  useEffect(() => { setLockedAssets(lockedAssetIds(deals)); }, [deals]);
  const setBaseCurve = guarded(setBaseCurveRaw);
  const setAnchorToLive = guarded(setAnchorToLiveRaw);
  // View-only until signed in with a database workspace open (changes are
  // saved only there), and for viewers of a database workspace.
  const viewerOnly = !!(session && dbLink?.id && dbLink.role === "viewer");
  // 1.2.20 (sample data version 31): the made-up data service kept whole, with the sample pipeline deals' markets,
  // once the firm holds the sample file and the database script has been run. Nothing is asked of the person.
  const holdsSampleService = !!comps?.market?.services?.files?.some((f) => f.name === SAMPLE_SERVICE_FILE);
  useEffect(() => {
    if (!session || !dbLink?.id || viewerOnly || !holdsSampleService) return;
    keepSampleServiceWhole(dbLink.id, comps.market, { todayISO: todayLocalISO() }).catch(() => {});
  }, [session, dbLink?.id, viewerOnly, holdsSampleService]); // eslint-disable-line react-hooks/exhaustive-deps
  const noWorkspace = !!session && !dbLink?.id;
  const roleLocked = REQUIRE_SIGN_IN && (!session || viewerOnly || noWorkspace);
  // 1.3.3: THE phone rule. On a phone every page is read, not edited: `locked` turns every page's editing off, as it
  // does for a Read Only person. What a phone may still do (lib/phoneRule.js) asks `roleLocked`, the person's role.
  const phoneLock = onPhone === true;
  const locked = roleLocked || phoneLock;
  useEffect(() => {
    lockedRef.current = roleLocked;
    phoneRef.current = phoneLock;
  });
  const [lockFlash, setLockFlash] = useState(false);
  useEffect(() => {
    if (!lockHint) return;
    const t0 = setTimeout(() => setLockFlash(true), 0);
    const t1 = setTimeout(() => setLockFlash(false), 1200);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
    };
  }, [lockHint]);
  const [live, setLive] = useState(null);
  const [liveStatus, setLiveStatus] = useState("loading"); // loading | ok | error

  function effectiveCurve(curve, anchor, liveRates) {
    return anchor && liveRates?.avg30 ? anchorCurveToLive(curve, liveRates.avg30.rate).curve : curve;
  }

  // Puts a curve on every deal; linked deals re-map onto every tab.
  function applyCurveToDeals(curve, forcePensford = false) {
    setDealsRaw((prev) =>
      prev.map((d) => {
        // 1.1.34 (H8): only a deal that has a screening copy. It used to be
        // given the default one (a made-up $10,000,000 price), and that
        // counted as an unsaved change each time the live rate feed answered.
        if (!d.quick) return d;
        const q = d.quick;
        const quick = { ...q, forwardCurve: curve, sofrCurveSource: forcePensford ? "pensford" : q.sofrCurveSource };
        return { ...d, quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : d.inputs };
      })
    );
  }

  // An imported Pensford curve replaces the base curve on every deal.
  function handleCurveImport(curve) {
    if (!requireEdit()) return;
    setBaseCurve(curve);
    applyCurveToDeals(effectiveCurve(curve, anchorToLive, live), true);
  }

  function handleAnchorToggle(on) {
    if (!requireEdit()) return;
    setAnchorToLive(on);
    applyCurveToDeals(effectiveCurve(baseCurve, on, live));
  }

  function loadLiveRates() {
    setLiveStatus("loading");
    return fetchNyFedRates()
      .then((r) => {
        setLive(r);
        setLiveStatus("ok");
        return r;
      })
      .catch(() => {
        setLiveStatus("error");
        return null;
      });
  }

  // On load: fetch live NY Fed rates and anchor the default curve. Nothing is
  // restored from the browser: the workspace opens from the database after
  // sign-in. Old browser data (other than an unmigrated workspace) is deleted.
  useEffect(() => {
    let cancelled = false;
    clearLegacyExtras();
    hydrated.current = true;
    Promise.resolve()
      .then(() => setReady(true))
      .then(() => fetchNyFedRates())
      .then((r) => {
        if (cancelled) return;
        setLive(r);
        setLiveStatus("ok");
        // 1.1.12 (code review): anchor the firm's own curve if it has loaded by
        // now, not the built-in one (which was then saved over it for everyone).
        if (r.avg30) applyCurveToDeals(anchorCurveToLive(baseCurveRef.current ?? DEFAULT_CURVE, r.avg30.rate).curve);
      })
      .catch(() => !cancelled && setLiveStatus("error"));
    return () => {
      cancelled = true;
    };
    // Runs once on mount; later updates go through the handlers above.
  }, []);

  // Database sign-in: follow the Supabase session (confirmation and password
  // reset links land here).
  useEffect(() => {
    let stop = false;
    let unsub = () => {};
    Promise.resolve()
      .then(async () => {
        if (!supabase()) { if (!stop) setAuthReady(true); return; }
        unsub = onAuthChange((sess, event) => {
          if (stop) return;
          setSession(sess);
          if (event === "PASSWORD_RECOVERY") {
            setPwRecovery(true);
            setCloudOpen(true);
          }
        });
        const sess = await getSession();
        if (!stop) { setSession(sess); setAuthReady(true); }
        // 1.2.8: Google or Apple sent the person back with a problem: say why on the sign-in form, and tidy the address.
        const why = returnError(window.location.href);
        let again = false;
        try { again = sessionStorage.getItem(SIGN_IN_AGAIN) === "1"; sessionStorage.removeItem(SIGN_IN_AGAIN); } catch { /* no storage */ }
        if (again && !sess && !stop) setCloudOpen(true);
        if (why && !stop) {
          if (!sess) { setSignInProblem(why); setCloudOpen(true); }
          window.history.replaceState(null, "", withoutReturn(window.location.href));
        }
      })
      .catch(() => { if (!stop) setAuthReady(true); });
    return () => {
      stop = true;
      unsub();
    };
  }, []);
  // After signing in: claim invites, then open the firm (phase Q: one firm,
  // no workspaces to choose). Data an older version left in this browser is
  // cleared, never imported. Someone with no access sees a message; nothing
  // is created for them.
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId || !ready) return;
    let stop = false;
    claimInvites()
      .catch(() => {})
      .then(async () => {
        if (stop || dbLinkRef.current) return;
        clearLegacyBrowserData();
        const firm = await loadFirm(userId);
        if (stop || dbLinkRef.current) return;
        if (!firm) {
          setDbLink({ id: null, name: "", error: "You don't have access to the firm's data yet. Ask an Admin to add you (Setup → People)." });
          return;
        }
        // 1.1.36: only a firm saved record by record opens. One still in the old one-file format is not opened (it used to be, in a save mode that no longer exists).
        if (firm.storage !== "records") { setDbLink({ id: null, name: "", error: "Your firm's data is in the old one-file format, which Baywise no longer opens. Run supabase/firm_records.sql to move it to record-by-record saving." }); return; }
        await openFirm(firm);
      })
      .catch((e) => !stop && setDbLink({ id: null, name: "", error: e.message }));
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, ready]);
  // Live updates: other people's saves appear on screen (phase Q).
  const firmId = dbLink?.mode === "records" ? dbLink.id : null;
  const applyRemoteRef = useRef(null);
  useEffect(() => {
    if (!firmId) return;
    return subscribeRecords(firmId, (row) => applyRemoteRef.current?.(row));
  }, [firmId]);
  useEffect(() => {
    applyRemoteRef.current = applyRemote;
    if (typeof window !== "undefined" && window.__BAYWISE_TEST__) window.__baywiseApplyRemote = applyRemote;
  });
  // The asset on screen is remembered per browser.
  useEffect(() => {
    try {
      // 1.1.36: only once the firm is open. Written at start-up it replaced the
      // remembered asset with the default before the firm was read, so every
      // reload opened on the first sample asset.
      if (activeDealId && dbLinkRef.current?.id) localStorage.setItem(ACTIVE_DEAL_KEY, activeDealId);
    } catch {}
  }, [activeDealId, dbLink?.id]);
  // Verified change log for the Change Log tab.
  useEffect(() => {
    if (activeTab !== "changes" || !dbLink?.id || !session) return;
    let stop = false;
    fetchAudit(dbLink.id)
      .then((r) => !stop && setDbLog(r))
      .catch(() => {});
    if (dbLink.mode === "records") loadRecords(dbLink.id).then((rows) => !stop && setDeletedRows(rows.filter((r) => r.deleted))).catch(() => {});
    return () => {
      stop = true;
    };
  }, [activeTab, dbLink?.id, dbLink?.version, session]);

  // Save to the database RECORD_SAVE_SECONDS
  // after the last change (scheduled in the effect below), on Save changes,
  // and when the tab is hidden or closed.
  // Leaving with unsaved changes asks first, because nothing is kept in the
  // browser.
  const saveRef = useRef(null);
  useEffect(() => {
    saveRef.current = () => saveToDbNow().catch(() => {});
  });
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && saveRef.current?.();
    const onLeave = (e) => {
      const l = dbLinkRef.current;
      if (l && (l.dirty || dbSaving.current) && l.role !== "viewer") {
        saveRef.current?.();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onLeave);
      clearTimeout(dbTimer.current);
    };
  }, []);

  // Track every change: update the change log and schedule a database save.
  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => {
      // Change log: compare with the last snapshot and record what changed.
      const snap = auditSnapshot({ deals, savedDeals, funds, comps, valuations, baseCurve, pipeline, gpPartners });
      let log = auditLogRef.current;
      if (auditBaseline.current && !auditNote.current) {
        let changes = diffWorkspace(auditBaseline.current, snap);
        const src = auditSource.current;
        auditSource.current = null;
        if (src) {
          // Replace the generic diff of what was applied with field-level entries.
          const prefix = (path) => JSON.stringify(path.slice(0, path[0] === "funds" ? 3 : 4));
          const prefixes = new Set(src.entries.map((e) => prefix(e.path)));
          changes = changes.filter((c) => !(c.path && prefixes.has(prefix(c.path))));
          changes.push(...src.entries.map((e) => ({ ...e, source: src.label })));
        }
        if (changes.length) log = appendChanges(log, changes, { user: editorName });
      } else if (auditNote.current) {
        log = appendChanges(log, [], { user: editorName, note: auditNote.current });
        auditNote.current = null;
      }
      auditBaseline.current = snap;
      // Database: take the baseline after opening, or mark unsaved changes.
      let schedule = false;
      if (dbLinkRef.current?.mode === "records") {
        // Phase Q: unsaved = any record that differs from its saved version.
        const pending = recordItems(recBase.current, savableRecords({ deals, savedDeals, funds, baseCurve, anchorToLive, comps, pipeline, gpPartners, workflows, valuations, v: 1, app: "industrial-uw", importedFromVersion: importedRef.current })).length > 0;
        if (pending) {
          if (!dbLinkRef.current.dirty) {
            dbLinkRef.current = { ...dbLinkRef.current, dirty: true };
            setDbLink((l) => (l ? { ...l, dirty: true } : l));
          }
          schedule = true;
        }
      }
      if (log !== auditLogRef.current) {
        auditLogRef.current = log;
        setAuditLog(log);
      }
      latestData.current = { v: 1, app: "industrial-uw", deals, savedDeals, funds, baseCurve, anchorToLive, activeDealId, comps, pipeline, gpPartners, workflows, valuations, auditLog: log, importedFromVersion: importedRef.current };
      if (schedule) {
        // 1.1.12 (code review): the wait is counted from the first unsaved
        // edit, so continuous editing can't put the save off for ever.
        firstUnsavedAt.current ??= Date.now();
        const wait = recordSaveSeconds() * 1000;
        clearTimeout(dbTimer.current);
        dbTimer.current = setTimeout(() => saveRef.current?.(), Math.max(1000, Math.min(wait, firstUnsavedAt.current + wait - Date.now())));
      } else firstUnsavedAt.current = null;
    }, 150);
    return () => clearTimeout(t);
    // auditLog/auditUser are read through refs/closure; changes to them alone don't need a save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals, savedDeals, funds, baseCurve, anchorToLive, activeDealId, comps, pipeline, gpPartners, workflows, valuations]);

  // ── Export / import the workspace as a JSON file (a backup copy you keep,
  // or to load one into the open database workspace).
  function handleExportWorkspace() {
    const at = new Date().toISOString();
    const data = { v: 1, app: "industrial-uw", exportedAt: at, savedAt: dbLink?.savedAt ?? at, deals, savedDeals, funds, baseCurve, anchorToLive, activeDealId, comps, pipeline, gpPartners, workflows, valuations, auditLog };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), `baywise-data-${at.slice(0, 10)}.json`);
    setImportMsg({ ok: true, text: `Backup downloaded: ${plural(deals.length, "deal")}, ${plural(Object.keys(funds).length, "fund")} and ${plural(comps.comps?.length ?? 0, "comp")}.` });
  }

  async function handleImportWorkspace(file) {
    if (!requireEdit()) return;
    let saved;
    try {
      saved = JSON.parse(await file.text());
    } catch {
      setImportMsg({ ok: false, text: "That file isn't a workspace export (it couldn't be read as JSON)." });
      return;
    }
    if (!isWorkspace(saved)) {
      setImportMsg({ ok: false, text: "That file isn't a workspace export (no deals found)." });
      return;
    }
    if (session && dbLink?.role !== "owner") {
      setImportMsg({ ok: false, text: "Only an Admin can restore from a backup." });
      return;
    }
    if (!window.confirm(`Restore from ${file.name}? This replaces ALL of the firm's data, for everyone, with the backup (${plural(saved.deals.length, "deal")}). Anything not in the backup is removed from the app. A backup of the current data downloads first.`)) return;
    handleExportWorkspace(); // safety copy of what's there now
    applyWorkspace(saved, `Restored from backup ${file.name}`);
    setImportMsg({ ok: true, text: `Restored ${plural(saved.deals.length, "deal")}, ${plural(Object.keys(saved.funds ?? {}).length, "fund")} and ${plural(saved.comps?.comps?.length ?? 0, "comp")} from ${file.name}. The data from before is in the backup that just downloaded.` });
  }

  // Loads a saved workspace (database row or export) into the app.
  function applyWorkspace(saved, note) {
    // Fill settings added since it was saved with their defaults and re-map
    // linked deals onto the full model.
    const w = normalizeWorkspaceFunds(saved);
    setDealsRaw(w.deals);
    setSavedDealsRaw(w.savedDeals);
    setFundsRaw(w.funds);
    const base = saved.baseCurve?.points?.length ? saved.baseCurve : DEFAULT_CURVE;
    const anchor = typeof saved.anchorToLive === "boolean" ? saved.anchorToLive : true;
    setBaseCurveRaw(base);
    setAnchorToLiveRaw(anchor);
    setActiveDealIdRaw(w.deals.some((d) => d.id === saved.activeDealId) ? saved.activeDealId : w.deals[0].id);
    setCompsRaw({ ...DEFAULT_COMPS_STATE, ...(saved.comps ?? {}) });
    setPipelineRaw({ ...EMPTY_PIPELINE, ...(saved.pipeline ?? {}) });
    setGpPartnersRaw(gpPartnersOf(saved.gpPartners));
    setWorkflowsRaw(workflowsOf(saved.workflows));
    setValuationsRaw(saved.valuations && typeof saved.valuations === "object" ? saved.valuations : {});
    // The loaded workspace brings its own change log; the load itself is logged.
    const loaded = Array.isArray(saved.auditLog) ? saved.auditLog : [];
    auditLogRef.current = loaded;
    setAuditLog(loaded);
    noteAudit(note || "Loaded a workspace");
    // Re-anchor the imported curve to today's live rate, as on page load.
    if (anchor && live?.avg30) applyCurveToDeals(anchorCurveToLive(base, live.avg30.rate).curve);
  }

  // ── Database (Supabase) ──
  function linkDb(ws, extra = {}) {
    const link = { id: ws.id, name: ws.name, version: ws.version, role: ws.role, developer: !!ws.developer, savedAt: null, dirty: false, error: null, conflict: false, ...extra };
    resetSaveBrake(); // 1.3.3.5.2.1 (R17): opening the firm again lets saving start again
    dbLinkRef.current = link;
    notesThrough.current = null;
    setDbLink(link);
  }

  // Phase Q: opens the firm from its records.
  async function openFirm(firm) {
    clearTimeout(dbTimer.current);
    const rows = await loadRecords(firm.id);
    const data = dataFromRecords(rows);
    if (!isWorkspace(data)) throw new Error("Your firm has no assets yet, so there is nothing to open. What is on screen is sample data (fictional).");
    let active = null;
    try {
      active = localStorage.getItem(ACTIVE_DEAL_KEY);
    } catch {}
    recBase.current = new Map(rows.map((r) => [recId(r.kind, r.key), r]));
    importedRef.current = data.importedFromVersion; // 1.1.31: kept through later saves, so the import banner does not come back
    applyWorkspace({ ...data, activeDealId: active || data.activeDealId }, `Opened ${firm.name}`);
    dbBaseline.current = auditSnapshot({ deals: [], savedDeals: [], funds: {}, comps: null, valuations: {}, baseCurve: null, ...data });
    const newest = rows.reduce((m, r) => (r.updated_at && r.updated_at > m ? r.updated_at : m), "") || null;
    linkDb(firm, { mode: "records", savedAt: newest });
  }

  // Puts one record into what's on screen without logging it as this
  // person's edit (a remote change, or a reload after a conflict).
  function putRecord(row) {
    const cur = latestData.current ?? workspaceData();
    const next = applyRecord(cur, row);
    latestData.current = { ...cur, ...next };
    auditBaseline.current = auditSnapshot(next);
    // 1.1.31: the change-log baseline is what the database holds (every record
    // at its saved version), not the screen. It used to take the screen, so
    // this person's unsaved edits to other records lost their change-log rows.
    if (dbLinkRef.current?.mode === "records") dbBaseline.current = auditSnapshot({ deals: [], savedDeals: [], funds: {}, comps: null, valuations: {}, baseCurve: null, ...dataFromRecords([...recBase.current.values()]) });
    else dbBaseline.current = auditSnapshot(next);
    // Only this one record is replaced, in the lists as they are now (not a
    // copy up to 150 ms old), so keystrokes in another record are kept.
    const one = (list) => (prev) => applyRecord({ [list]: prev }, row)[list];
    if (row.kind === "deal") {
      setDealsRaw(one("deals"));
      if (row.deleted && activeDealIdRef.current === row.key && next.deals.length) setActiveDealIdRaw(next.deals[0].id);
    } else if (row.kind === "saved_deal") setSavedDealsRaw(one("savedDeals"));
    else if (row.kind === "fund") setFundsRaw(one("funds"));
    else if (row.kind === "valuation") setValuationsRaw(one("valuations"));
    else if (row.kind === "settings") {
      setCompsRaw({ ...DEFAULT_COMPS_STATE, ...(next.comps ?? {}) });
      setPipelineRaw({ ...EMPTY_PIPELINE, ...(next.pipeline ?? {}) });
      setGpPartnersRaw(gpPartnersOf(next.gpPartners));
      setWorkflowsRaw(workflowsOf(next.workflows));
      if (next.baseCurve?.points?.length) setBaseCurveRaw(next.baseCurve);
      if (typeof next.anchorToLive === "boolean") setAnchorToLiveRaw(next.anchorToLive);
    }
  }

  // Live update from the database (another person's save).
  function applyRemote(row) {
    const l = dbLinkRef.current;
    if (!l || l.mode !== "records" || !row || row.kind === "local_log") return;
    const id = recId(row.kind, row.key);
    const base = recBase.current.get(id);
    if (base && row.version <= base.version) return; // our own save, or older
    const cur = latestData.current;
    if (!cur) return;
    if (base) {
      // An unsaved edit here to the same record wins locally; its save then
      // meets the conflict and reloads that record.
      const mine = savableRecords(cur).find((r) => r.kind === row.kind && r.key === row.key);
      if (mine && !sameData(mine.data, base.data)) return;
    }
    recBase.current.set(id, { ...row });
    putRecord(row);
  }

  const recordLabel = (kind, key) =>
    kind === "deal" || kind === "saved_deal"
      ? [...deals, ...savedDeals].find((d) => d.id === key)?.inputs?.propertyName || "A deal"
      : kind === "fund" ? `Fund terms of ${key}` : kind === "valuation" ? "Valuations" : "Settings";

  // A save met a newer version: reload that record and keep everything else.
  // 1.1.12 (code review): the two versions are merged field by field (lib/
  // records.js mergeData), so neither person's work is replaced; where both
  // changed the same field, this browser's edit is kept and named.
  async function reloadConflict(l, c) {
    const row = await loadRecord(l.id, c.kind, c.key);
    const label = recordLabel(c.kind, c.key);
    const id = recId(c.kind, c.key);
    const who = row?.updated_by_email || "someone else";
    if (row && !row.deleted) {
      const base = recBase.current.get(id);
      const mine = savableRecords(latestData.current ?? workspaceData()).find((r) => r.kind === c.kind && r.key === c.key);
      const m = mine ? mergeData(base?.data ?? {}, mine.data, row.data) : { data: row.data, conflicts: [] }; // 1.1.15: with no earlier copy here (a record both people created), still merged
      recBase.current.set(id, row); // the retry saves the merged record on top of their version
      putRecord({ ...row, data: m.data });
      const both = [...new Set(m.conflicts.map((p) => p.split(".").slice(-1)[0].replace(/\[.*$/, "")))].slice(0, 4);
      setRecordNotice(`${label} was also changed by ${who}. Both sets of changes were merged${both.length ? `; where you both changed the same field (${both.join(", ")}), yours was kept` : ""}.`);
    } else if (row) {
      recBase.current.set(id, row);
      putRecord(row);
      setRecordNotice(`${label} was removed by ${who}.`);
    } else {
      recBase.current.delete(id);
    }
  }

  // Saves to the linked database workspace with the field-level changes since
  // the last save (stamped with the signed-in user by the database).
  // confirmed: the person pressed a Save button themselves. A save the app starts on its own (autosave) while someone
  // else is on the same asset or portfolio waits, and the bar asks (1.3.3.1, the user, 12/3: "Ask before saving").
  async function saveToDbNow(force = false, confirmed = false) {
    const l = dbLinkRef.current;
    if (!l || !session || l.role === "viewer" || dbSaving.current) return;
    if (!force && !l.dirty) return;
    if (l.conflict && !force) return;
    const here = alsoHereRef.current;
    if (confirmed) { saveAnswered.current = askKey(here.others, here.key); if (saveAskRef.current) { saveAskRef.current = ""; setSaveAsk(""); } }
    else if (l.dirty && (saveAskRef.current || mustAsk(here.others, here.key, saveAnswered.current))) {
      const q = saveAskRef.current || saveQuestion(here.others, here.key);
      if (q !== saveAskRef.current) { saveAskRef.current = q; setSaveAsk(q); }
      return;
    }
    const data = latestData.current ?? workspaceData();
    const snap = auditSnapshot(data);
    let changes = dbBaseline.current && dbBaseline.current !== "pending" ? diffWorkspace(dbBaseline.current, snap) : [];
    // 1.1.36: the notes still to send are those after the last note that was
    // in a save that went through, not those after the time the save
    // finished: a note written while a save was out was newer than the data
    // sent and older than its finish, so it was never logged.
    const sent = linesToSend(data.auditLog, notesThrough.current ?? l.savedAt);
    const through = sent.through;
    const notes = sent.notes.map((e) => ({ area: "Workspace", item: e.item, field: e.field, note: e.note }));
    // Rent roll fields set from a lease abstract: logged field by field with
    // their source (the note) instead of as one rent roll change.
    const sourced = sent.sourced;
    if (sourced.length) {
      const prefix = (path) => JSON.stringify(path.slice(0, path[0] === "funds" ? 3 : 4));
      const prefixes = new Set(sourced.map((e) => prefix(e.path)));
      changes = changes.filter((c) => !(c.path && prefixes.has(prefix(c.path))));
    }
    if (changes.length > BULK_LIMIT) changes = [{ area: "Workspace", item: "Bulk change", field: `${changes.length} fields changed`, note: "Bulk change" }];
    changes.push(...sourced.map((e) => ({ area: e.area, item: e.item, field: e.field, path: e.path, from: e.from, to: e.to, note: e.source })));
    return saveRecordsNow(l, data, snap, [...notes, ...changes], 0, through);
  }

  // Phase Q: saves only the records that changed, each checked against the
  // version it was loaded at. A newer version elsewhere reloads that record
  // (never overwritten) and the rest is saved.
  function saveAgainSoon() {
    clearTimeout(dbTimer.current);
    dbTimer.current = setTimeout(() => saveRef.current?.(), 1000);
  }
  async function saveRecordsNow(l, data, snap, changes, attempt = 0, through = null) {
    const items = recordItems(recBase.current, savableRecords(data));
    const clean = () => {
      dbBaseline.current = snap;
      if (through) notesThrough.current = through;
      // 1.1.31: an edit made while this save was out is still unsaved. It
      // stays marked unsaved and is saved a second later (it used to be
      // marked saved and left on screen only).
      const still = !!latestData.current && recordItems(recBase.current, savableRecords(latestData.current)).length > 0;
      const next = { ...dbLinkRef.current, savedAt: new Date().toISOString(), dirty: still, error: null, conflict: false };
      dbLinkRef.current = next;
      setDbLink(next);
      if (still) saveAgainSoon();
    };
    if (!items.length) return clean();
    dbSaving.current = true;
    try {
      const res = await saveRecords(l.id, items, changes);
      for (const it of items) {
        const id = recId(it.kind, it.key);
        const prev = recBase.current.get(id);
        const v = res.find((x) => x.kind === it.kind && x.key === it.key)?.version ?? (prev?.version ?? 0) + 1;
        recBase.current.set(id, { ...prev, kind: it.kind, key: it.key, sort: it.sort ?? prev?.sort ?? 0, data: it.deleted ? prev?.data : it.data, deleted: !!it.deleted, version: v });
      }
      clean();
      if (activeTab === "changes") fetchAudit(l.id).then(setDbLog).catch(() => {});
    } catch (e) {
      if (e.conflict?.kind && attempt < 3) {
        dbSaving.current = false;
        await reloadConflict(l, e.conflict);
        return saveRecordsNow(l, latestData.current ?? data, auditSnapshot(latestData.current ?? data), changes, attempt + 1, through); // keep the change-log rows through the retry
      }
      setDbLink((x) => (x ? { ...x, error: e.message } : x));
      throw e;
    } finally {
      dbSaving.current = false;
    }
  }




  const workspaceData = () => ({ v: 1, app: "industrial-uw", savedAt: new Date().toISOString(), deals, savedDeals, funds, baseCurve, anchorToLive, activeDealId, comps, pipeline, gpPartners, workflows, valuations, auditLog, importedFromVersion: importedRef.current });



  // ── Fund terms ──
  function handleFundTermsChange(name, patch) {
    if (!requireEdit()) return;
    setFunds((prev) => ({ ...prev, [name]: { ...DEFAULT_FUND_TERMS, ...(prev[name] ?? {}), name, ...patch } }));
  }

  function handleFundSave(terms, { addCurrentDeal } = {}) {
    if (!requireEdit()) return;
    // Keep data stored on the fund that the terms editor doesn't edit (capital activity).
    setFunds((prev) => ({ ...prev, [terms.name]: { ...(prev[terms.name] ?? {}), ...terms } }));
    if (addCurrentDeal) setInputs((prev) => ({ ...prev, fundName: terms.name }));
    setFundEditor(null);
  }

  function handleDeleteFund(name) {
    if (!requireEdit()) return;
    setFunds((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  const curveShiftBp = live?.avg30 ? anchorCurveToLive(baseCurve, live.avg30.rate).shiftBp : null;

  function setLinked(linked) {
    if (!requireEdit()) return;
    setDeals((prev) =>
      prev.map((d) =>
        d.id === activeDealId
          ? {
              ...d,
              linked,
              inputs: linked
                ? toMainInputs(d.quick ?? quickBase(d), d.inputs)
                : { ...d.inputs, noiOverrideEnabled: d.inputs.noiOverrideEnabled },
            }
          : d
      )
    );
  }

  const activeDeal = deals.find((d) => d.id === activeDealId) ?? deals[0];
  // 1.2.7: the asset on screen is sold and locked (not while an administrator has it unlocked).
  const soldLock = lockInfo(activeDeal?.inputs);
  const lockedHere = locked || soldLock.locked;
  const [leasingAll, setLeasingAll] = useState(true); // Active Leasing opens on every available unit
  // 1.2.39, design step 3 (user, 12/3: "Ok to build as recommended"): one asset picker. The pages that can show every asset
  // (ALL_TABS) take All assets from the asset list at the top; their own switches are gone. They open on the asset chosen.
  const [allHere, setAllHere] = useState(false);
  const inputs = activeDeal.inputs;

  function setInputs(updater) {
    if (!requireEdit()) return;
    setDeals((prev) =>
      prev.map((d) =>
        d.id === activeDealId
          ? { ...d, ...uwStamp(d), inputs: safeHold(typeof updater === "function" ? updater(d.inputs) : updater) }
          : d
      )
    );
  }

  // Leases tab → Apply to rent roll: replaces the deal's units (open or
  // saved) and logs each field as from the lease abstract.
  // Leases and Documents tabs: change a deal's inputs (open or saved) and log
  // each field as from the document. entries: [{ field, from, to, key?,
  // unitId?, unitName? }] (unit entries are logged under the unit).
  function applyToDeal(dealId, nextInputs, entries, label) {
    if (!requireEdit()) return false;
    const key = deals.some((d) => d.id === dealId) ? "deals" : savedDeals.some((d) => d.id === dealId) ? "savedDeals" : null;
    if (!key) return false;
    const deal = (key === "deals" ? deals : savedDeals).find((d) => d.id === dealId);
    const area = key === "deals" ? "Deal" : "Saved deal";
    auditSource.current = {
      label,
      entries: entries.map((e) => ({
        area,
        item: deal.inputs.propertyName || dealId,
        field: e.unitId ? `Unit ${e.unitName} › ${e.field}` : e.field,
        path: e.unitId ? [key, dealId, "inputs", "units", e.unitId, e.key] : [key, dealId, "inputs", ...String(e.key).split(".")],
        from: e.from,
        to: e.to,
      })),
    };
    const set = (list) => list.map((d) => (d.id === dealId ? { ...d, inputs: typeof nextInputs === "function" ? nextInputs(d.inputs) : nextInputs } : d));
    if (key === "deals") setDeals(set);
    else setSavedDeals(set);
    return true;
  }
  function handleApplyLease(dealId, units, entries, label) {
    return applyToDeal(dealId, (inp) => ({ ...inp, units }), entries, label);
  }
  // Documents tab → a quarter's valuation mark from an appraisal.
  function applyToMark(dealId, quarter, mark, entries, label) {
    if (!requireEdit()) return false;
    const deal = firmFundDeals.find((d) => d.id === dealId);
    auditSource.current = { label, entries: entries.map((e) => ({ area: "Valuation", item: deal?.inputs?.propertyName || dealId, field: `${quarter} › ${e.field}`, path: ["valuations", dealId, quarter, e.key], from: e.from, to: e.to })) };
    setValuationsByPerson((prev) => ({ ...prev, [dealId]: { ...(prev[dealId] ?? {}), [quarter]: { ...((prev[dealId] ?? {})[quarter] ?? {}), ...mark } } }));
    return true;
  }
  // Rent Roll → rent delinquency (Yardi) stored with the fund. An import is
  // logged as one note; per-tenant notes as normal changes.
  function setDelinquency(fundName, updater, note, log) {
    if (!requireEdit()) return;
    if (note) noteAudit(note);
    // 1.1.37: a tenant's status, next step or note is logged as its own line (who it is about, from and to).
    // Edits made one after another (a status, then a date, then a note) are each kept: the lines not yet written are added to, not replaced.
    if (log) {
      const entry = { area: "Rent delinquency", item: log.item, field: log.field, path: ["funds", fundName, "delinquency", "work", ...(log.key ?? [])], from: log.from, to: log.to }; // its own path, so the log does not fold a status, a date and a note into one line
      const waiting = auditSource.current?.label === "Rent Delinquency" ? auditSource.current.entries : [];
      auditSource.current = { label: "Rent Delinquency", entries: [...waiting, entry] };
    }
    setFunds((prev) => {
      const cur = prev[fundName] ?? { ...DEFAULT_FUND_TERMS, name: fundName };
      return { ...prev, [fundName]: { ...cur, delinquency: updater(cur.delinquency) } };
    });
  }
  // Documents tab → fund terms and limits from the LPA / PPM.
  function applyToFund(fundName, nextTerms, entries, label) {
    if (!requireEdit()) return false;
    auditSource.current = { label, entries: entries.map((e) => ({ area: "Fund terms", item: fundName, field: e.field, path: ["funds", fundName, ...String(e.key).split(".")], from: e.from, to: e.to })) };
    setFunds((prev) => ({ ...prev, [fundName]: { ...DEFAULT_FUND_TERMS, ...(prev[fundName] ?? {}), name: fundName, ...nextTerms } }));
    return true;
  }
  // Documents tab → New deal from an offering memo.
  function handleNewDealFrom(overrides, note) {
    if (!requireEdit()) return null;
    const d = newDeal(overrides);
    noteAudit(note);
    setDeals((prev) => [...prev, d]);
    setActiveDealId(d.id);
    return d.id;
  }

  // Exit cap from the Sales Comps tab: linked deals change the Quick
  // Underwrite input (which re-maps to every tab); others change the model.
  function handleSetExitCap(pct) {
    if (activeDeal.linked) setQuick((q) => ({ ...q, exitCapPct: pct }));
    else setInputs((prev) => ({ ...prev, exitCapRatePct: pct }));
  }

  // Pipeline (phase M): Screen opens the deal in Underwriter (a deal with
  // no fund, so it stays out of the fund until it's converted).
  function pipelineToDeal(pl) {
    // No expected close: the end of the quarter about three months out.
    const d0 = new Date();
    const close = pl.expectedClose || new Date(Date.UTC(d0.getUTCFullYear(), Math.floor((d0.getUTCMonth() + 3) / 3) * 3 + 3, 0)).toISOString().slice(0, 10);
    const quick = { ...quickBase({ inputs: { submarketId: pl.submarketId ?? null } }), ...toQuickInputs(pl), acquisitionDate: close };
    const base = { ...DEFAULT_INPUTS, propertyName: pl.name || "Pipeline deal", address: pl.address, city: pl.city, state: pl.state, ...(pl.zip ? { zip: String(pl.zip) } : {}), ...(pl.sf ? { squareFootage: pl.sf } : {}), fundName: "", units: [] };
    return { id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, linked: true, quick, inputs: toMainInputs(quick, base), pipelineId: pl.id };
  }
  function handleScreenPipeline(pl) {
    if (!requireEdit()) return;
    // 1.1.35: the deal's underwriting in the portfolio selected in the
    // header when it has one there, else the one last opened. A deal with
    // none gets its first one, in the selected portfolio ("" under All
    // portfolios: "Model in" on the Underwriter then names it).
    const u = (scope && underwritingFor(pl, scope, deals)) || currentUnderwriting(pl, deals);
    if (u) { setActiveDealId(u.dealId); preloadImpact(u.dealId, u.fund); setActiveTab("quick"); return; }
    const d = pipelineToDeal(pl);
    noteAudit(`Screened pipeline deal ${pl.name}${scope ? ` in ${scope}` : ""}`);
    setDeals((prev) => [...prev, d]);
    setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === pl.id ? { ...withUnderwriting(x, { fund: scope || "", dealId: d.id, at: todayLocalISO() }), stage: x.stage === "watching" ? "screening" : x.stage, ...(x.stage === "watching" ? { stageDate: todayLocalISO() } : {}) } : x)) }));
    setActiveDealId(d.id);
    preloadImpact(d.id, scope || "");
    setActiveTab("quick");
  }
  // 1.1.35, "Model in" on the Underwriter (lib/pipelineUnderwritings.js
  // modelInAction): open the deal's underwriting in that portfolio, name the
  // portfolio of one that has none yet, or start a new one as a copy of the
  // most recent.
  const [startedFrom, setStartedFrom] = useState(null); // { dealId, fund, saved } of the copy just made
  function handleModelIn(row, fund) {
    if (!row) return;
    const act = modelInAction(row, fund, deals, { activeDealId });
    if (act.kind === "open") { setStartedFrom(null); setActiveDealId(act.dealId); preloadImpact(act.dealId, fund); return; }
    if (!requireEdit()) return;
    const today = todayLocalISO();
    if (act.kind === "assign") {
      noteAudit(`${row.name}: underwriting assigned to ${fund}`);
      setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? assignFund(x, act.dealId, fund) : x)) }));
      preloadImpact(act.dealId, fund);
      return;
    }
    const from = act.kind === "copy" ? deals.find((d) => d.id === act.from.dealId) : null;
    const d = from ? copyUnderwritingDeal(from, { today }) : pipelineToDeal(row);
    noteAudit(from ? `${row.name}: new underwriting in ${fund || "no portfolio yet"}, started from the ${act.from.fund || "first"} underwriting` : `Screened pipeline deal ${row.name}${fund ? ` in ${fund}` : ""}`);
    setDeals((prev) => [...prev, d]);
    setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? withUnderwriting(x, { fund, dealId: d.id, at: today }) : x)) }));
    setStartedFrom(from ? { dealId: d.id, fund: act.from.fund, saved: savedAt(act.from, deals) } : null);
    setActiveDealId(d.id);
    preloadImpact(d.id, fund);
  }
  // Documents tab: an offering memo starts a pipeline row (phase M).
  function handleAddPipelineFromOM(inp, doc) {
    if (!requireEdit()) return false;
    const row = makePipelineDeal({ name: inp.propertyName || doc.title || "Deal from OM", address: inp.address, city: inp.city, state: inp.state, sf: inp.squareFootage, askingPrice: inp.purchasePrice, noi: inp.noiYear1, source: `OM${doc.title ? `: ${doc.title}` : ""}`, omDocId: doc.id, stage: "screening" }, { by: session?.user?.email ?? "" });
    noteAudit(`Added ${row.name} to the pipeline from an offering memo`);
    setPipeline((p) => ({ ...p, deals: [...(p.deals ?? []), row] }));
    return true;
  }

  // Portfolio Impact: the one deliberate step that puts a candidate in a fund.
  function handleAddToFund(dealId, fund) {
    if (!requireEdit()) return;
    const d = deals.find((x) => x.id === dealId);
    if (!d) return;
    noteAudit(`Added ${d.inputs.propertyName} to ${fund} from Portfolio Impact`);
    setDeals((prev) => prev.map((x) => (x.id === dealId ? { ...x, inputs: { ...x.inputs, fundName: fund } } : x)));
    setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (underwritingsOf(x).some((u) => u.dealId === dealId) ? withUnderwriting(x, { fund, dealId, at: todayLocalISO() }) : x)) }));
  }
  const [impactPreselect, setImpactPreselect] = useState([]);
  // Portfolio Impact's fund when it opens from the Screener (the deal's target fund).
  const [impactFund, setImpactFund] = useState("");
  // Underwriter (user, 11/25, 1.1.6): the Pipeline row picked when it has
  // no model to show (cleared when the deal on screen changes), and the row
  // just screened by picking it (for the "screened just now" note).
  const [pickedRowId, setPickedRowId] = useState(null);
  const [justScreened, setJustScreened] = useState(null);
  useEffect(() => { setPickedRowId(null); }, [activeDealId]);
  // The deal on the Screener pre-loads Portfolio Impact as the candidate, in
  // its target fund (user, 11/25, 1.1.6).
  function preloadImpact(dealId, fund = "") {
    setImpactPreselect([dealId]);
    setImpactFund(fund || "");
  }
  // Picking in the Screener's Pipeline Deal dropdown (lib/screenerPicker.js).
  function handlePickScreener(value) {
    if (value.startsWith("deal:")) { setJustScreened(null); setActiveDealId(value.slice(5)); return; }
    const row = (pipeline.deals ?? []).find((r) => `row:${r.id}` === value);
    if (!row) return;
    setJustScreened(null);
    // 1.1.35: the row's underwriting in the portfolio selected in the header, when it has one there.
    const inScope = scope && row.stage !== "closed" ? underwritingFor(row, scope, deals) : null;
    const st = screenerState(row, deals, inScope?.dealId ?? null);
    if (st.model) {
      setStartedFrom(null);
      setActiveDealId(st.model.id);
      setPickedRowId(null);
      if (st.kind === "screened") preloadImpact(st.model.id, fundOfDeal(pipeline.deals ?? [], st.model.id));
      return;
    }
    if (st.kind === "new" && !locked) {
      // Screening on pick (user, 11/25): the model is built from the Pipeline
      // figures and linked to the row, as the Pipeline's Screen does.
      const d = pipelineToDeal(row);
      noteAudit(`Screened pipeline deal ${row.name} from the Underwriter`);
      setDeals((prev) => [...prev, d]);
      setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? { ...withUnderwriting(x, { fund: scope || "", dealId: d.id, at: todayLocalISO() }), stage: x.stage === "watching" ? "screening" : x.stage, ...(x.stage === "watching" ? { stageDate: todayLocalISO() } : {}) } : x)) }));
      setActiveDealId(d.id);
      setJustScreened(row.id);
      preloadImpact(d.id, scope || "");
      return;
    }
    setPickedRowId(row.id);
  }
  // The Pipeline row on the Screener and what it shows (lib/screenerPicker.js).
  const screenRow = selectedRow(pipeline.deals ?? [], deals, { activeDealId: activeDeal?.id ?? null, pickedRowId });
  const screenSt = screenerState(screenRow, deals, activeDeal?.id ?? null);
  function handleSendToFundImpact(pl) {
    if (!requireEdit()) return;
    const u = (scope && underwritingFor(pl, scope, deals)) || currentUnderwriting(pl, deals);
    let id = u?.dealId, fund = u?.fund ?? (scope || "");
    if (!id) {
      const d = pipelineToDeal(pl);
      id = d.id;
      noteAudit(`Sent pipeline deal ${pl.name} to Portfolio Impact`);
      setDeals((prev) => [...prev, d]);
      setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === pl.id ? withUnderwriting(x, { fund, dealId: d.id, at: todayLocalISO() }) : x)) }));
    }
    preloadImpact(id, fund);
    setActiveTab("impact");
  }

  // 1.1.35: converting a closed deal. The user chooses which underwriting
  // becomes the asset (ConvertDialog); with one there is no choice to make;
  // with none the Pipeline says "Underwrite first".
  const [convertAsk, setConvertAsk] = useState(null); // the Pipeline row's id while the choice is open
  // An underwriting's headline figures (the tabs, the comparison, the conversion choice).
  const uwFigures = (deal) => {
    if (!deal) return {};
    try { const r = underwrite(deal.inputs); return { price: deal.inputs.purchasePrice, loan: r.debt.loanAmount, equity: r.debt.equityRequired, irr: r.returns.irr, multiple: r.returns.equityMultiple }; }
    catch { return { price: deal.inputs?.purchasePrice }; }
  };
  function handleConvertPipeline(pl) {
    if (!requireEdit()) return;
    const opts = convertOptions(pl, deals);
    if (!opts.length) { window.alert(liveUnderwritings(pl, deals).length ? `Choose the portfolio ${pl.name} is modelled in first (Underwriter → Model in).` : `Underwrite ${pl.name} first (Acquisitions → Underwriter).`); return; }
    if (opts.length > 1) { setConvertAsk(pl.id); return; }
    const close = pl.expectedClose || todayLocalISO();
    if (!window.confirm(`Convert ${pl.name} to an asset of ${opts[0].fund}, acquired ${close}? It becomes a normal deal in the portfolio (logged).`)) return;
    convertPipelineFrom(pl, opts[0].dealId);
  }
  function convertPipelineFrom(pl, chosenId) {
    if (!requireEdit()) return;
    const plan = convertPlan(pl, chosenId);
    if (!plan || !plan.fund) return;
    const close = pl.expectedClose || todayLocalISO();
    const others = plan.underwritings.filter((u) => u.dealId !== plan.assetId).map((u) => u.fund || "no portfolio");
    noteAudit(`Converted pipeline deal ${pl.name} to an asset of ${plan.fund}${others.length ? ` (its underwriting${others.length === 1 ? "" : "s"} in ${others.join(", ")} kept as history)` : ""}`);
    // 1.2.4: a detailed underwriting's rent roll becomes the asset's Rent Roll (lib/underwriterHandover.js); its returns stay on the build-up's years.
    setDeals((prev) => applySwap(prev, plan.swap).map((d) => (d.id === plan.assetId ? withUnderwrittenRentRoll({ ...d, inputs: { ...d.inputs, fundName: plan.fund, acquisitionDate: close }, ...(d.quick ? { quick: { ...d.quick, acquisitionDate: close } } : {}) }, close, newUnit) : d)));
    setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === pl.id ? afterConvert(x, plan, close) : x)) }));
    setConvertAsk(null);
  }

  function handleAddDeal() {
    if (!requireEdit()) return;
    const d = newDeal(NEW_ASSET_BLANK); // 1.2.0 (D15): empty, no made-up figures
    setDeals((prev) => [...prev, d]);
    setActiveDealId(d.id);
    setActiveTab("units");
  }

  // Opens a saved fund snapshot as a live deal (moved out of the saved list
  // so the fund counts it once).
  function handleOpenSnapshot(id) {
    if (!requireEdit()) return;
    const snap = savedDeals.find((d) => d.id === id);
    if (!snap) return;
    setDeals((prev) => (prev.some((d) => d.id === id) ? prev : [...prev, { id, inputs: snap.inputs }]));
    setSavedDeals((prev) => prev.filter((d) => d.id !== id));
    setActiveDealId(id);
  }

  const results = useMemo(() => underwrite(inputs), [inputs]);

  // Live fund membership: every open deal with a fund name is in that fund
  // and recalculates as it is edited. Saved snapshots ("Add to Fund") are
  // fixed copies and sit alongside them.
  // One spelling per fund (see lib/fundNames), so every tab groups the same
  // assets together even if a Fund field was typed differently.
  const resolveFund = useMemo(() => fundNameResolver(funds, deals, savedDeals), [funds, deals, savedDeals]);
  // 1.3.3.5.2 (A11, E59): the firm's portfolio assets by the one rule (lib/portfolioAssets.js): every open deal that
  // names a portfolio and every saved snapshot that is not also open, each as the model of its own inputs.
  const firmFundDeals = useMemo(() => portfolioAssets(deals, savedDeals, resolveFund), [deals, savedDeals, resolveFund]);
  // "Working on": every tab below sees only the chosen fund (All funds = the firm).
  const workingOptions = useMemo(() => workingOnOptions(funds, firmFundDeals.map((d) => d.inputs.fundName)), [funds, firmFundDeals]);
  const scope = validWorkingOn(workingOn, workingOptions);
  // 1.3.3.1 (the user, 12/3): who else of the firm is on the same asset or portfolio (lib/presence.js). Each person
  // sends only who they are and where; nothing is saved. A save while someone else is there is asked about first.
  const [presenceStates, setPresenceStates] = useState([]);
  const myPresence = useMemo(() => presenceState({ email: session?.user?.email, name: session?.user?.user_metadata?.full_name || session?.user?.user_metadata?.name, tab: activeTab, dealId: activeDealId, fund: scope }), [session, activeTab, activeDealId, scope]);
  const myPresenceRef = useRef(myPresence);
  const presenceHandle = useRef(null);
  const presenceUser = session?.user?.id ?? null, presenceFirm = dbLink?.id ?? null;
  useEffect(() => {
    if (!presenceUser || !presenceFirm) return undefined;
    const h = joinPresence(presenceFirm, myPresenceRef.current, (states) => setPresenceStates(Array.isArray(states) ? states : []));
    presenceHandle.current = h;
    return () => { h.leave(); presenceHandle.current = null; setPresenceStates([]); };
  }, [presenceUser, presenceFirm]);
  useEffect(() => { myPresenceRef.current = myPresence; presenceHandle.current?.update(myPresence); }, [myPresence]);
  const alsoHere = useMemo(() => othersOn(presenceStates, myPresence), [presenceStates, myPresence]);
  const alsoHereRef = useRef({ others: [], key: "" });
  const saveAnswered = useRef(""); // the people and the place the last "Save anyway" was for
  const [saveAsk, setSaveAsk] = useState(""); // the question shown in the bar while a save waits for an answer
  const saveAskRef = useRef("");
  useEffect(() => {
    alsoHereRef.current = { others: alsoHere, key: myPresence.key };
    // The colleague left before an answer: nothing to ask any more, so the waiting save goes on.
    if (saveAskRef.current && !alsoHere.length) { saveAskRef.current = ""; setSaveAsk(""); saveRef.current?.(); }
  }, [alsoHere, myPresence.key]);
  // 1.3.1: what a person may do on a workflow, and the steps waiting for them on Home.
  const wfWho = useMemo(() => ({ email: session?.user?.email ?? "", role: appRole, members: firmMembers, todayISO: todayLocalISO(), fund: scope || "", phone: phoneLock }), [session, appRole, firmMembers, scope, phoneLock]);
  const workflowItems = useMemo(() => homeItems(workflows, wfWho), [workflows, wfWho]);
  const changeWorkflows = (next, note) => { if (next === workflows) return; setWorkflows(next); if (note) noteAudit(note); };
  // 1.3.3: a step or an approval on a workflow card is what a phone may do; the workflow editor in Setup is not.
  const workflowFor = (subject, opts = {}) => <WorkflowCard workflows={workflows} onChange={(next, note) => phoneAct(() => changeWorkflows(next, note))} subject={subject} who={wfWho} {...opts} />;
  // The checks Baywise does by itself: a step waiting on an issued IC memo or on the sold lock moves on when the records say so.
  useEffect(() => {
    if (appRole === "viewer" || !workflows.runs.some((r) => r.status === "open")) return;
    const ctxOf = (run) => {
      if (run.subject.kind === "deal") return { memos: (pipeline?.deals ?? []).find((r) => r.id === run.subject.id)?.icMemos ?? [] };
      const owner = deals.find((d) => (d.inputs?.dispositions ?? []).some((x) => x.id === run.subject.id));
      return { memos: (owner?.inputs?.dispositions ?? []).find((x) => x.id === run.subject.id)?.icMemos ?? [], locked: !!owner && lockInfo(owner.inputs).closedLocked };
    };
    const next = runChecks(workflows, ctxOf, { at: todayLocalISO() });
    if (next !== workflows) phoneAct(() => setWorkflows(next)); // Baywise's own check, so it moves on a phone too (1.3.3)
  }, [workflows, pipeline, deals, appRole]); // eslint-disable-line react-hooks/exhaustive-deps
  const fundDeals = useMemo(() => scopeDeals(firmFundDeals, scope, resolveFund), [firmFundDeals, scope, resolveFund]);
  const viewFunds = useMemo(() => scopeFunds(funds, scope), [funds, scope]);
  // Rent Delinquency: a portfolio's deals as they are now (the asset on screen included).
  const delinquencyDealsOf = useMemo(() => (name) => fundDeals.filter((d) => resolveFund(d.inputs.fundName) === name).map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs })), [fundDeals, deals, resolveFund]);
  // Total Economics (1.1.9): shown when there is a portfolio with assets
  // (1.1.10: the firm is always the operator, so every portfolio counts).
  const firmBoth = useMemo(() => firmFundDeals.some((d) => d.inputs?.fundName?.trim()), [firmFundDeals]);
  const viewDeals = useMemo(() => scopeOpenDeals(deals, scope, resolveFund, pipeline), [deals, scope, resolveFund, pipeline]);
  // Document Library (user, 11/24): every deal, open or saved, firm-wide.
  const libraryDeals = useMemo(() => { const seen = new Set(); return [...deals, ...savedDeals].filter((d) => d?.id && !seen.has(d.id) && seen.add(d.id)); }, [deals, savedDeals]);
  // Tab count badges (11/24): active pipeline deals, sales in progress, offers on them.
  const tabCounts = useMemo(() => {
    const pl = (pipeline?.deals ?? []).filter((d) => PIPELINE_ACTIVE.includes(d.stage)); // 1.1.35: every active deal, for every portfolio
    const sales = fundDeals.flatMap((d) => (d.inputs?.dispositions ?? []).filter((x) => ACTIVE_SALE_STAGES.includes(x.stage)));
    return { pipeline: pl.length, forsale: sales.length, offers: sales.reduce((n, x) => n + (x.offers?.length ?? 0), 0) };
  }, [pipeline, scope, fundDeals]);
  // A deal outside the chosen fund isn't left open: switch to the fund's first asset.
  useEffect(() => {
    if (scope && viewDeals.length && !viewDeals.some((d) => d.id === activeDealId)) setActiveDealIdRaw(viewDeals[0].id);
  }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remembered choice: the sign-in's saved value, else this browser's.
  useEffect(() => {
    let v = session?.user?.user_metadata?.working_on;
    if (v == null) { try { v = localStorage.getItem("baywise.workingOn"); } catch {} }
    if (typeof v === "string") setWorkingOnRaw(v);
  }, [session?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Revert from the change log: put one field back (only if unchanged since).
  function handleRevert(entry) {
    if (!requireEdit()) return { ok: false, reason: "View only" };
    const root = revertRoot({ deals, funds, valuations, pipeline });
    const r = applyRevert(entry, root);
    if (!r.ok) return r;
    auditSource.current = { label: revertLabel(entry), entries: [r.log] }; // 1.1.36: names the change that was reverted
    const key = entry.path[0];
    if (key === "deals") setDeals(r.root.deals);
    else if (key === "funds") setFunds(r.root.funds);
    else if (key === "valuations") setValuations(r.root.valuations);
    else if (key === "pipeline") setPipeline((p) => ({ ...p, deals: r.root.pipeline }));
    return r;
  }
  // Restore one deal / fund / pipeline deal as of a date (preview, then apply).
  function restorePreview(recordPath, dateISO) {
    // The database log when there is one (verified), else the working log.
    const log = session && dbLink?.id && dbLog?.length ? dbLog : auditLog;
    return restoreAsOf(revertRoot({ deals, funds, valuations, pipeline }), log, recordPath, dateISO);
  }
  function handleRestore(recordPath, dateISO, item) {
    if (!requireEdit()) return { ok: false, reason: "View only" };
    const r = restorePreview(recordPath, dateISO);
    if (!r.changes.length) return { ok: false, reason: "Nothing to restore" };
    auditSource.current = { label: `Restore as of ${dateISO}`, entries: r.changes.map((c) => ({ area: recordPath[0] === "funds" ? "Fund terms" : recordPath[0] === "pipeline" ? "Pipeline" : "Deal", item, field: c.field, path: c.path, from: c.now, to: c.restored, revertOf: "restore" })) };
    if (recordPath[0] === "deals") setDeals(r.root.deals);
    else if (recordPath[0] === "funds") setFunds(r.root.funds);
    else if (recordPath[0] === "pipeline") setPipeline((p) => ({ ...p, deals: r.root.pipeline }));
    return { ok: true, count: r.changes.length };
  }
  // Recently deleted: bring a deal, saved copy or fund back as it was.
  function handleUndelete(item) {
    if (!requireEdit()) return false;
    if (item.kind === "deal") setDeals((prev) => (prev.some((d) => d.id === item.key) ? prev : [...prev, item.data]));
    else if (item.kind === "saved_deal") setSavedDeals((prev) => (prev.some((d) => d.id === item.key) ? prev : [...prev, item.data]));
    else if (item.kind === "fund") setFunds((prev) => (item.key in prev ? prev : { ...prev, [item.key]: item.data }));
    else return false;
    setDeletedRows((rows) => rows.filter((r) => !(r.kind === item.kind && r.key === item.key)));
    return true;
  }
  // Dispositions (phase P): edit one asset's inputs (its sales).
  function updateDealInputs(dealId, fn) {
    if (!requireEdit()) return;
    setDeals((prev) => prev.map((d) => (d.id === dealId ? { ...d, inputs: safeHold(fn(d.inputs)) } : d)));
  }
  // Sell/Hold → Start sale: a new sale on the asset (or open the one in progress).
  const [saleOpen, setSaleOpen] = useState(null);
  function handleStartSale(dealId) {
    const d = deals.find((x) => x.id === dealId);
    if (!d) return;
    const cur = (d.inputs.dispositions ?? []).find((s) => ACTIVE_SALE_STAGES.includes(s.stage));
    if (cur) { setSaleOpen(cur.id); setActiveTab("forsale"); return; }
    if (!requireEdit()) return;
    const sale = makeSale({ reason: "hold_reached", startedFrom: "sellhold" });
    noteAudit(`Started a sale of ${d.inputs.propertyName || "an asset"} from Sell/Hold Analysis`);
    updateDealInputs(dealId, (inp) => ({ ...inp, dispositions: [...(inp.dispositions ?? []), sale] }));
    setSaleOpen(sale.id);
    setActiveTab("forsale");
  }
  function setWorkingOn(v) {
    setWorkingOnRaw(v);
    try { localStorage.setItem("baywise.workingOn", v); } catch {}
    if (session) saveWorkingOn(v).catch(() => {});
  }
  // Open deals that aren't in any fund (shown on Portfolio Return so they
  // can be added back with one click).
  const unassignedDeals = deals.filter((d) => !d.inputs.fundName?.trim());
  // 1.2.39 (user, 12/3: "Exclude pipeline deals from this page. It should only show owned assets."): Portfolio Return's
  // "not in any portfolio" line leaves out a pipeline deal's underwritings, which belong to no portfolio by design (1.1.35).
  const pipelineUwIds = new Set((pipeline?.deals ?? []).flatMap((r) => underwritingsOf(r).map((u) => u.dealId)));
  const ownedUnassigned = unassignedDeals.filter((d) => !pipelineUwIds.has(d.id));
  function handleAssignFund(id, fundName) {
    if (!requireEdit()) return;
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, inputs: { ...d.inputs, fundName } } : d)));
  }

  const { debt, returns, annualCashFlows, waterfall, irrFlows } = results;

  function handleSaveDeal() {
    if (!requireEdit()) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    // A deal with a fund name is already in the fund live; label the copy.
    const isLive = !!inputs.fundName?.trim();
    setSavedDeals((prev) => [
      ...prev,
      {
        id,
        inputs: isLive
          ? { ...inputs, propertyName: `${inputs.propertyName || "Deal"} (snapshot)` }
          : { ...inputs },
        irrFlows: [...(irrFlows ?? [])],
        opFlows: annualCashFlows.map((cf) => cf.pretaxCashFlow),
        reversion: returns.equityReversion,
        exitValue: returns.exitValue, // gross sale price, for the disposition fee (11/24)
        reserveBasis: annualCashFlows.map((cf) => (cf.debtService ?? 0) + (cf.tiAndLeasing ?? 0) + (cf.assetMgmtFees ?? cf.belowLineAMFees ?? 0) + (cf.managementFee ?? 0) + (cf.constructionMgmtFee ?? 0)),
        metrics: {
          irr: returns.irr,
          equityMultiple: returns.equityMultiple,
          yearOneCashOnCash: returns.yearOneCashOnCash,
          equityRequired: debt.equityRequired,
          loanAmount: debt.loanAmount,
        },
      },
    ]);
  }

  function handleRemoveDeal(id) {
    if (!requireEdit()) return;
    // Live deals leave the fund (fund name cleared) but stay open.
    if (deals.some((d) => d.id === id)) {
      setDeals((prev) =>
        prev.map((d) => (d.id === id ? { ...d, inputs: { ...d.inputs, fundName: "" } } : d))
      );
      return;
    }
    setSavedDeals((prev) => prev.filter((d) => d.id !== id));
  }

  const [sampleOpen, setSampleOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false); // asset inputs slide-over (phase O)
  const testLoaded = savedDeals.some((d) => d.id.startsWith("test-"));

  function handleLoadTest() {
    if (!requireEdit()) return;
    noteAudit("Loaded the test scenario");
    const { savedDeals: testDeals } = generateTestScenario();
    // Three saved Model Fund I assets; earlier test deals are replaced.
    setDealsOpen((prev) => {
      const existing = prev.filter((d) => !d.id.startsWith("test-"));
      return existing.length ? existing : [linkedDeal()];
    });
    setActiveDealId((prev) => (prev.startsWith("test-") ? deals.find((d) => !d.id.startsWith("test-"))?.id ?? "deal-1" : prev));
    setSavedDeals((prev) => [...prev.filter((d) => !d.id.startsWith("test-")), ...testDeals]);
    // 1.3.3.5.2 (E30, E31): the sample capital record is rebuilt from the assets whenever sample data loads, so each test
    // asset's purchase has its entry (only the sample's own rows; a record a person keeps is left as it is).
    const todayISO = todayLocalISO(), after = [...deals.filter((d) => !d.id.startsWith("test-")), ...savedDeals.filter((d) => !d.id.startsWith("test-")), ...testDeals];
    setFunds((prev) => { const t = prev[SAMPLE_FUND_NAME], next = t ? withSampleCapitalRecord(t, after, { todayISO }) : t; return next === t ? prev : { ...prev, [SAMPLE_FUND_NAME]: next }; });
    setActiveTab("fund");
  }

  // Re-creates the nine sample deals (discarding edits to them), puts the
  // active deal in the sample fund, and opens the Portfolio Return tab.
  function handleLoadSamplePortfolio() {
    if (!requireEdit()) return;
    noteAudit("Loaded Model Fund I (sample assets rebuilt, with sample business plans, prospects, valuations and market data, construction data and pre-screened pipeline deals)");
    // 1.1.4 (user, 11/25): the rebuilt assets come with the sample business
    // plans and actuals and the sample leasing pipeline, so the Watch List,
    // Active Leasing and Vacant Units have data in one click.
    const todayISO = todayLocalISO();
    // 1.1.13: built in lib/sampleFund.js (plans, leasing, tenant credit,
    // submarkets and marks, construction data, and the terms that exist only
    // in the sample documents), so tests build the same fund.
    const sf = buildSampleFund({ todayISO, funds, market: comps?.market, valuations });
    // A rebuilt asset's sample sale keeps the id of the sample sale the asset
    // had, so the sale documents already filed on it stay attached.
    const built = sf.deals.map((d) => {
      const was = (deals.find((x) => x.id === d.id)?.inputs?.dispositions ?? []).find((s) => s.startedFrom === "Sample sale (fictional)" && !["closed", "withdrawn"].includes(s.stage));
      return was && (d.inputs.dispositions ?? []).length ? { ...d, inputs: { ...d.inputs, dispositions: d.inputs.dispositions.map((s, i) => (i === 0 ? { ...s, id: was.id } : s)) } } : d;
    });
    const credit = sf.credit;
    setComps((c) => ({ ...c, market: sf.market }));
    setValuations((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(sf.valuations).filter((id) => id.startsWith("sample-deal-")).map((id) => [id, sf.valuations[id]])) }));
    // The sample pipeline deals come pre-screened: each gets its model, so
    // it opens straight into the Underwriter (rows already screened keep
    // theirs).
    const plRows = (() => {
      const have = new Map((pipeline?.deals ?? []).map((d) => [d.id, d]));
      return samplePipelineDeals(todayISO, { by: session?.user?.email ?? "" }).map((r) => have.get(r.id) ?? r);
    })();
    // 1.3.3.5.2 (B3b): a new deal now starts at the firm's market cap rate; the sample underwritings keep the sample's own 5.00% exit cap, as the automatic load makes them (lib/samplePipelineUw.js).
    const screened = plRows.filter((r) => !liveUnderwritings(r, deals).length).map((r) => { const d = { ...pipelineToDeal(r), id: sampleUwId(r.id) }; return [r.id, sampleRemodel(d, { ...d.quick, exitCapPct: SAMPLE_EXIT_CAP_PCT })]; });
    const screenedBy = new Map(screened);
    setDealsOpen((prev) => [
      ...prev.filter((d) => !d.id.startsWith("sample-deal-")),
      ...built,
      ...screened.map(([, d]) => d),
    ]);
    const sampleBm = withSampleBenchmarks(comps?.benchmarks, { todayISO });
    if (sampleBm !== comps?.benchmarks) setComps((c) => ({ ...c, benchmarks: withSampleBenchmarks(c?.benchmarks, { todayISO }) }));
    // 1.3.1: a workflow in use on each sample pipeline deal and sample sale in progress, only where it has none.
    setWorkflows((w) => withSampleWorkflows(w, { pipelineDeals: plRows, deals: built, todayISO }));
    // Make sure the fund has terms (a workspace saved before the rename
    // keeps the terms it had under the old name) and $100M of commitments
    // unless commitments were already entered.
    setFunds((prev) => {
      const terms = prev[SAMPLE_FUND_NAME] ?? { ...DEFAULT_FUND_TERMS, ...(prev[OLD_SAMPLE_FUND_NAME] ?? {}), name: SAMPLE_FUND_NAME };
      const next = { ...terms, ...sampleFundTermsPatch(terms), ...((terms.entities ?? []).length ? {} : { entities: sampleEntities() }), ...(credit.delinquency ? { delinquency: credit.delinquency } : {}), targetEquity: terms.targetEquity > 0 ? terms.targetEquity : SAMPLE_FUND_COMMITMENTS, ...(terms.feeModel ? {} : SAMPLE_FUND_FEE_TERMS), ...(terms.portfolioManager ? {} : { portfolioManager: SAMPLE_FUND_FEE_TERMS.portfolioManager }), rentRollModel: MTM_MODEL, testDataModel: TEST_DATA_MODEL, noiModel: NOI_MODEL, sicModel: SIC_MODEL, sizingModel: SIZING_MODEL };
      // 1.1.22: the fund-level sample records, only where the fund has none.
      let records = {};
      const opts = { todayISO, valuations: sf.valuations, curve: effectiveCurve(baseCurveRef.current, anchorToLive, live), candidates: screenedBy.get(SAMPLE_IMPACT_PIPELINE_ID) ? [screenedBy.get(SAMPLE_IMPACT_PIPELINE_ID)] : [samplePipelineCandidate(deals, plRows)].filter(Boolean), benchmarks: sampleBm };
      try { records = sampleFundData(built, next, opts); } catch { /* the fund loads without them */ }
      let fund = { ...next, ...records };
      // 1.3.3.5.2.1 (open list R14): the sample's own fund records the fund already held (made by the automatic load from
      // the assets as they were) are made again from the assets just rebuilt, as the upgrade does (version 36 below);
      // only the sample's own records, by id or author, so a record a person made is kept.
      try { fund = refreshSampleFundRecords(fund, sampleFundData(built, withoutSampleRecords(next), opts)); } catch { /* the records stay as they are */ }
      try { fund = withSampleCapitalRecord(fund, [...deals.filter((d) => !d.id.startsWith("sample-deal-")), ...built, ...savedDeals], { todayISO }); } catch { /* the record stays as it is */ }
      return { ...prev, [SAMPLE_FUND_NAME]: fund };
    });
    // The fictional pipeline deals load with the sample fund too (1.1, user
    // 11/25); ones already there are kept as they are.
    setPipeline((p) => {
      const cur = p?.deals ?? [];
      const have = new Set(cur.map((d) => d.id));
      const link = (r) => (screenedBy.has(r.id) ? withUnderwriting(r, { fund: SAMPLE_FUND_NAME, dealId: screenedBy.get(r.id).id, at: todayISO }) : r);
      const add = plRows.filter((r) => !have.has(r.id)).map(link);
      return { ...p, deals: [...cur.map(link), ...add] };
    });
    // 1.1.26: the sample joint venture and separate account load with it (only what is missing).
    const ven = sampleVenturesFull({ deals, funds, valuations, gp: gpPartners, pipeline: pipeline?.deals ?? [] }, { baseInputs: DEFAULT_INPUTS, todayISO, toDeal: pipelineToDeal }, sampleVenturesToAdd); // 1.1.28: with their plans, leasing, credit and property management data
    setGpPartners(ven.gp);
    addSampleVentures(ven);
    // 1.1.35: the sample underwritings (the JV deals' own, and the second one on the deal under contract).
    {
      const link = (r) => (screenedBy.has(r.id) ? withUnderwriting(r, { fund: SAMPLE_FUND_NAME, dealId: screenedBy.get(r.id).id, at: todayISO }) : r);
      addSampleUnderwritings([...(pipeline?.deals ?? []).map(link), ...plRows.map(link), ...ven.pipeline], [...deals, ...screened.map(([, d]) => d), ...ven.deals], { ...ven.funds, ...funds, [SAMPLE_FUND_NAME]: true });
    }
    setActiveTab("fund");
    // The sample documents and tenant-named leases (database only; skipped
    // signed out). Runs after the deals above are set.
    // 1.1.27: the joint venture's and separate account's documents go on the assets and portfolios just added (or already there).
    const venAssets = [...deals.filter((d) => isSampleVentureDeal(d.id)), ...ven.deals.filter((d) => isSampleVentureDeal(d.id))];
    handleAddSampleDocs({ deals: [...built, ...venAssets.filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i)], funds: { ...ven.funds, ...funds, [SAMPLE_FUND_NAME]: funds[SAMPLE_FUND_NAME] ?? {} } }).catch(() => {});
  }

  // Drawn photos and floor plans for the sample assets (phase L), added to
  // sample assets with no photos or plan; edits to them are kept.
  function handleAddSampleMedia() {
    if (!requireEdit()) return;
    const n = deals.filter((d) => withSampleMedia(d) !== d).length;
    if (!n) { window.alert("Every sample asset already has photos or a floor plan."); return; }
    noteAudit(`Added drawn sample photos and floor plans to ${n} sample asset${n === 1 ? "" : "s"}`);
    setDealsOpen((prev) => prev.map(withSampleMedia));
  }

  // Risk test data (phase L): made-up lenders, cap counterparties and
  // environmental entries on the sample assets, only where still empty.
  function handleAddRiskTestData() {
    if (!requireEdit()) return;
    const n = deals.filter((d) => withRiskTestData(d) !== d).length;
    if (!n) { window.alert("The sample assets already have lenders, cap providers and environmental entries."); return; }
    noteAudit(`Added risk test data (lenders, cap providers, environmental) to ${n} sample asset${n === 1 ? "" : "s"}`);
    setDealsOpen((prev) => prev.map(withRiskTestData));
  }

  // Sample documents (user, 11/25): upload the fictional Model Fund I
  // documents (fund, asset, disposition and leases) with their abstracts.
  const [sampleDocMsg, setSampleDocMsg] = useState("");
  // fromLoad (Load Model Fund I, 1.1.6): the rebuilt deals, and the blank-
  // tenant leases on the sample assets are replaced by the named ones.
  async function handleAddSampleDocs(fromLoad = null) {
    if (!requireEdit()) return;
    if (!(session && dbLink?.id)) { if (!fromLoad) window.alert("Sign in to the firm first: documents are stored in the database."); return; }
    const { addSampleDocuments, removeBlankSampleLeases } = await import("@/lib/sampleDocs");
    setSampleDocMsg("Adding sample documents…");
    try {
      const removed = fromLoad ? await removeBlankSampleLeases(dbLink.id) : 0;
      if (removed) noteAudit(`Removed ${removed} sample lease record${removed === 1 ? "" : "s"} with no tenant name (replaced by the named sample leases)`);
      const r = await addSampleDocuments({
        workspaceId: dbLink.id, email: session?.user?.email ?? null, deals: fromLoad?.deals ?? deals, funds: fromLoad?.funds ?? funds,
        onSale: (dealId, sale) => updateDealInputs(dealId, (inp) => ({ ...inp, dispositions: [...(inp.dispositions ?? []), sale] })),
        onProgress: (t) => setSampleDocMsg(`Adding sample documents… ${t}`),
      });
      noteAudit(`Added ${r.done.length} sample document${r.done.length === 1 ? "" : "s"} (fictional)`);
      // A sale created for the sale documents is saved at once, not left for
      // autosave (1.1.7; found in the 11/25 test fund load).
      setTimeout(() => saveRef.current?.(), 300);
      setSampleDocMsg("");
      window.alert(`${fromLoad ? `Model Fund I loaded. ${removed ? `Replaced ${removed} unnamed sample lease${removed === 1 ? "" : "s"}. ` : ""}` : ""}Added ${r.done.length} sample document${r.done.length === 1 ? "" : "s"} with their abstracts.${r.skipped.length ? ` ${r.skipped.length} skipped (already uploaded, or the asset isn't in the firm).` : ""}${r.failed.length ? `\n\n${r.failed.length} couldn't be added:\n${r.failed.slice(0, 5).map((f) => `• ${f.title ?? f.tenant}: ${f.error}`).join("\n")}` : ""}\n\nSee Library → Documents.`);
    } catch (e) {
      setSampleDocMsg("");
      window.alert(`Couldn't add the sample documents: ${e.message || e}`);
    }
  }

  // Mock comps (user, 11/24): fictional sales comps (Comps) and rent comps
  // (Active Leasing) for each sample asset that has none.
  function handleAddSampleComps() {
    if (!requireEdit()) return;
    const today = todayLocalISO();
    const n = deals.filter((d) => withSampleComps(d, today) !== d).length;
    if (!n) { window.alert("Every sample asset already has sales and rent comps."); return; }
    noteAudit(`Added fictional sales and rent comps to ${n} sample asset${n === 1 ? "" : "s"}`);
    setDealsOpen((prev) => prev.map((d) => withSampleComps(d, today)));
  }

  // Sample data menu: the fictional construction jobs and invoices (mock TI actuals) for Model Fund I.
  // Fictional pipeline deals (user, 11/24): added once; existing rows untouched.
  function handleAddSamplePipeline() {
    if (!requireEdit()) return;
    const rows = samplePipelineDeals(todayLocalISO(), { by: session?.user?.email ?? "" });
    const have = new Set((pipeline?.deals ?? []).map((d) => d.id));
    const add = rows.filter((r) => !have.has(r.id));
    if (!add.length) { window.alert("The sample pipeline deals are already in the pipeline."); return; }
    noteAudit(`Added ${add.length} fictional sample pipeline deal${add.length === 1 ? "" : "s"}`);
    setPipeline((p) => ({ ...p, deals: [...(p?.deals ?? []), ...add] }));
    addSampleUnderwritings([...(pipeline?.deals ?? []), ...add], deals, funds); // 1.1.35: each with its sample underwriting, where the sample portfolio exists
  }
  function handleAddConstructionTestData() {
    if (!requireEdit()) return;
    const jobs = parseJobs(parseCSV(SAMPLE_CONSTRUCTION_JOBS_CSV));
    const invoices = parseInvoices(parseCSV(SAMPLE_CONSTRUCTION_INVOICES_CSV));
    const r = importConstruction(deals.filter((d) => d.id.startsWith("sample-deal-")), { jobs, invoices, asOf: SAMPLE_CONSTRUCTION_AS_OF, source: "sample" });
    const ids = Object.keys(r.updates);
    if (!ids.length) { window.alert("Load Model Fund I first: the construction test data matches its sample assets."); return; }
    noteAudit(`Added construction test data (${jobs.length} jobs, ${invoices.length} invoices) to ${ids.length} sample asset${ids.length === 1 ? "" : "s"}`);
    setDeals((prev) => prev.map((d) => (r.updates[d.id] ? { ...d, inputs: { ...d.inputs, construction: r.updates[d.id] } } : d)));
  }

  // 1.1.12 (user, 11/27): no manual loading. When an owner opens a firm that
  // has Model Fund I and its sample material is behind SAMPLE_DATA_VERSION,
  // add what's missing with the owner's own session: sample tenant credit and
  // aged rent, the sample documents (credit report PDFs included) and the
  // sample GP partners. Each step adds only what isn't there and keeps the
  // user's own records; the fund's terms then record the version, so it runs
  // once per release that adds sample material. Logged in the change log.
  const sampleSyncRan = useRef(false);
  // 1.1.26: puts the sample joint venture and separate account into the
  // firm's data (lib/sampleVentures.js sampleVenturesToAdd: only what is missing).
  // 1.1.35: the sample pipeline deals' sample underwritings (one each, and a
  // second one on the deal under contract), only where they are missing
  // (lib/samplePipelineUw.js). rowsNow, dealsNow, fundsNow: what the firm
  // holds once the pieces being added in the same pass are counted.
  // A sample underwriting with new Underwriter inputs, its asset model kept in step.
  const sampleRemodel = (d, quick) => ({ ...d, quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : d.inputs });
  function addSampleUnderwritings(rowsNow, dealsNow, fundsNow) {
    const seen = new Set();
    const uniq = (list) => list.filter((x) => x?.id && !seen.has(x.id) && seen.add(x.id));
    const rows = uniq(rowsNow); seen.clear();
    const plan = sampleUnderwritingPlan(rows, uniq(dealsNow), {
      names: { fund: SAMPLE_FUND_NAME, jv: SAMPLE_VENTURE_NAMES[0] },
      has: (n) => !!fundsNow?.[n],
      today: todayLocalISO(),
      makeDeal: pipelineToDeal,
      remodel: (d, patch) => { const quick = { ...(d.quick ?? quickBase(d)), ...patch }; return { ...d, quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : d.inputs }; },
    });
    if (!plan.changed) return plan;
    // 1.2.3: the sample deal with a detailed underwriting gets it as its underwriting is made.
    const detailed = (d) => withSampleDetail(d, rows.find((r) => r.id === d.pipelineId), sampleRemodel);
    if (plan.addDeals.length) setDealsOpen((prev) => [...prev, ...plan.addDeals.filter((d) => !prev.some((x) => x.id === d.id)).map(detailed).map(withSampleModelZip)]); // 1.2.20: with the deal's zip code
    setPipeline((p) => ({ ...p, deals: (p?.deals ?? []).map(plan.patchRow) }));
    return plan;
  }
  function addSampleVentures(ven) {
    if (ven.deals.length) setDealsOpen((prev) => [...prev, ...ven.deals.filter((d) => !prev.some((x) => x.id === d.id))]);
    if (Object.keys(ven.funds).length) setFunds((prev) => ({ ...Object.fromEntries(Object.entries(ven.funds).filter(([n]) => !prev[n])), ...prev }));
    if (Object.keys(ven.valuations).length) setValuations((prev) => ({ ...Object.fromEntries(Object.entries(ven.valuations).filter(([id]) => !Object.keys(prev[id] ?? {}).length)), ...prev }));
    if (ven.pipeline.length) setPipeline((p) => ({ ...p, deals: [...(p?.deals ?? []), ...ven.pipeline.filter((r) => !(p?.deals ?? []).some((x) => x.id === r.id))] }));
  }
  async function syncSampleData() {
    const cur = latestData.current, l = dbLinkRef.current;
    if (!cur || !l?.id || l.role !== "owner" || lockedRef.current) return;
    systemRef.current = true; // the app's own update: it runs on a phone too (1.3.3)
    try { await syncSampleDataNow(cur, l); } finally { systemRef.current = false; }
  }
  async function syncSampleDataNow(cur, l) {
    const terms = cur.funds?.[SAMPLE_FUND_NAME];
    if (!terms || (terms.sampleDataVersion ?? 0) >= SAMPLE_DATA_VERSION || !cur.deals.some((d) => d.id.startsWith("sample-deal-"))) return;
    const todayISO = todayLocalISO();
    const email = session?.user?.email ?? null;
    setSampleDocMsg("Updating the Model Fund I sample data…");
    try {
      const startInputs = new Map(cur.deals.map((d) => [d.id, d.inputs]));
      // 1.1.13: what the sample documents say that the app didn't hold yet
      // (contract dates, lender terms, executed caps, the IC approval…), and
      // a property manager. Only empty fields are filled: nothing the user
      // entered is replaced.
      const fromVersion = terms.sampleDataVersion ?? 0;
      // 1.1.33 (finding C3): a sample item the person removed or cleared stays that way. The steps below that add
      // "only where there is none" ran at every release, so a removed sample limit, sale, research item, insurance
      // record, Property Management section or prospect came back each time. They now run only on a fund that has
      // not been through this release (version 17); a later release gates its own new step on its own version.
      const SAMPLE_LIMITS_SINCE = 17, firstPass = fromVersion < 17;
      // 1.3.3.5.2 (version 35, open list S1: no manual loading): what only "Load Model Fund I" added. The sample
      // submarkets with their statistics, each asset's tag and the valuations (where the firm holds none), the
      // business plans, prospects, tenant improvement jobs, photos and comps (on an asset that has none) and the
      // three sample pipeline deals (on a firm with none of them). lib/sampleRefresh.js; each is added to the firm's
      // data as it is now, before the steps below, which read them (the research reads the market data and the marks).
      const load35 = fromVersion < 35;
      const mk35 = load35 ? withSampleLoadMarket({ market: latestData.current?.comps?.market ?? cur.comps?.market, valuations: latestData.current?.valuations ?? cur.valuations ?? {}, deals: cur.deals, todayISO }) : null;
      const rows35 = (rows) => (load35 ? withSampleLoadPipeline(rows ?? [], { todayISO, by: email ?? "" }) : rows ?? []);
      const pipelineAdded35 = load35 && rows35(cur.pipeline?.deals) !== (cur.pipeline?.deals ?? []) && rows35(cur.pipeline?.deals).length !== (cur.pipeline?.deals ?? []).length;
      // The assets, as they are when the step runs: the tags are worked out again on that list.
      const withLoad35 = (list) => (load35 ? withSampleLoadAssets(list, { todayISO, tags: withSampleLoadMarket({ market: mk35.market, valuations: mk35.valuations, deals: list, todayISO }).tags }) : list);
      if (load35) {
        setComps((c) => { const m = withSampleLoadMarket({ market: c?.market, valuations: mk35.valuations, deals: latestData.current?.deals ?? cur.deals, todayISO }).market; return m === c?.market ? c : { ...c, market: m }; });
        setValuations((prev) => withSampleLoadMarket({ market: mk35.market, valuations: prev, deals: latestData.current?.deals ?? cur.deals, todayISO }).valuations);
        setPipeline((p) => { const rows = rows35(p?.deals); return rows === (p?.deals ?? []) || rows.length === (p?.deals ?? []).length ? p : { ...p, deals: rows }; });
      }
      // The sample tenant credit, worked out on the assets with the prospects just added (their screenings are part of it, as on the button's path).
      const credit = addSampleCredit(withLoad35(cur.deals), { todayISO, funds: cur.funds, fundName: SAMPLE_FUND_NAME });
      const withDocsCore = (d0) => {
        // 1.3.3.5.1 (version 34): the sample venture assets price their sale on the NOI of the year after it, as a fresh load does.
        let d = d0;
        if (fromVersion < 34 && isSampleVentureDeal(d.id)) { const v = withSampleForwardExit(d.inputs); if (v !== d.inputs) d = { ...d, inputs: v }; }
        if (!firstPass) return d; // 1.1.33: the steps below have run on this fund; a later release puts its own step, gated on its own version, above this line
        // 1.1.27: the joint venture's and separate account's assets: building and site facts (only where none) and the tenant that moved out (only where the asset has no move-out).
        if (isSampleVentureDeal(d.id)) {
          let v = withSampleVentureData(withSampleMoveOut(withSampleVentureFacts(d.inputs, d.id), d.id), d.id, { todayISO });
          // 1.1.32 (version 16): the loan holdback changed the loan. The sample sale's loan payoff and the one sample plan revision are rebuilt from the model as it is now; a plan a person has revised is left alone.
          // 1.1.33 (version 17): and again, for the plan's WALT target (now weighted by rent).
          if (fromVersion < 17) { v = refreshSampleClosedSale(v, d.id); v = refreshSamplePlan(v, sampleVenturePlan(v, d.id, { todayISO })); }
          return v === d.inputs ? d : { ...d, inputs: v };
        } // 1.1.28: and the business plan, leasing, tenant credit story and Property Management rows, each only where the asset has none
        if (!d.id.startsWith("sample-deal-")) return d;
        let inp = mergeCreditUpdate(d.inputs, credit.updates[d.id], startInputs.get(d.id)); // 1.1.31: only where the credit is still what it was when the load started
        inp = withSampleCmFeeBasis(inp, d.id); // 1.1.27: construction management on construction spending, only where the asset still holds the earlier sample fee // 1.1.18: only the credit fields, onto the asset as it is now
        inp = withSampleSale(applySampleDocTerms(inp, d.id, { keepExisting: true }), d.id); // the sales in progress, as their documents state them
        inp = withSampleRecourse(inp, d.id); // 1.2.5: recourse and guarantees, typed-by-hand style, on the sample loans with no loan agreement (only where the loan has none)
        inp = withSampleTermChanges(inp, d.id, { fromVersion }); // 1.1.21: sample figures that changed, only where the asset still holds the earlier sample value
        inp = withSampleLeaseSteps(inp, d.id); // 1.1.21: each sample lease's rent steps, on its tenant's unit (only where the unit has none)
        inp = withSampleSaleComps(inp); // 1.1.16: each sample sale's comps, copied from the asset's acquisition comps
        inp = withSampleSnda(withSampleAssetFacts(inp, d.id), d.id, { repair: fromVersion === 6 }); // 1.1.17: building and site facts, and SNDA statuses (only where none is set; 1.1.18 repairs a version-6 load that lost them)
        inp = withSampleResearch(inp, d.id, mk35?.market ?? latestData.current?.comps?.market ?? cur.comps?.market); // 1.1.21: third-party research, only where the asset has none
        inp = withSamplePropertyMgmt(inp, d.id); // 1.1.21: Property Management rows, only in the sections the asset has none in
        inp = withSampleDocProspect(inp, d.id); // 1.1.23: the prospect with fixed terms the sample leasing documents are written for (only where the asset does not have it)
        inp = withSampleResearchExtra(inp, d.id, { valuations: applySampleDocMarks(mk35?.valuations ?? latestData.current?.valuations ?? cur.valuations ?? {}) }); // 1.1.23: research items of the remaining types, each only where the asset does not have it
        inp = withSampleTenantInsurance(inp, d.id); // 1.1.29: when proof of insurance was requested and received, for the tenants with a sample lease (only where the asset has no record for the tenant)
        inp = withSampleCapitalJobs(withSample1130(inp, d.id), d.id); // 1.1.30: the Capex Budget as capital projects (in the plan too), the sample capital jobs their spending is read from (only jobs the asset does not have), and a use and office SF on every unit with mix targets, each only where the asset has none
        // 1.1.33 (version 17): the one sample plan revision (its WALT target is now weighted by rent) and the sample actuals (lines that add up to the cent), each only where it is still the sample's own.
        if (fromVersion < 17 && inp.businessPlan && inp.acquisitionDate && inp.acquisitionDate <= todayISO) {
          try { const fresh = sampleFundPlanFor(inp, d.id, { todayISO }); inp = refreshSampleActuals(refreshSamplePlan(inp, fresh), fresh); } catch { /* the plan stays as it is */ }
        }
        if (!String(inp.propertyManager ?? "").trim() && !inp.propertyManagementFirm) inp = { ...inp, ...samplePropertyManager(Number(d.id.replace("sample-deal-", "")) - 1) };
        const q = d.quick ? withSampleCmFeeBasis(d.quick, d.id) : d.quick; // the asset's screening copy follows, by the same rule
        return inp === d.inputs && q === d.quick ? d : { ...d, inputs: inp, ...(q !== d.quick ? { quick: q } : {}) };
      };
      // 1.3.3.5.2 (version 35): each step changes only its own fields, on the asset as it is now, after the steps above
      // (on a fund past version 17 those return the asset untouched, so this is the asset as the firm holds it).
      const marks35 = () => applySampleDocMarks(mk35?.valuations ?? latestData.current?.valuations ?? cur.valuations ?? {});
      const step35 = (d) => {
        if (!load35) return d;
        // The joint venture's and separate account's assets: the sold asset's closing payoff from the model as it is now,
        // then its hold as the year the sale fell in (E55), the one sample plan revision rebuilt (E38, E40, E43), and the
        // sample actuals where they are still the sample's own (the sold asset gains the month of its sale).
        if (isSampleVentureDeal(d.id)) {
          let v = d.inputs;
          try { v = withSampleSoldAsClosed(refreshSampleClosedSale(v, d.id), d.id); const fresh = sampleVenturePlan(v, d.id, { todayISO }); v = refreshSampleActuals(refreshSamplePlan(v, fresh), fresh, { addMissing: true }); } catch { v = d.inputs; }
          return v === d.inputs ? d : { ...d, inputs: v };
        }
        if (!d.id.startsWith("sample-deal-")) return d;
        // Model Fund I's assets: the sample sales as opportunistic sales started on the day of their broker opinion
        // (lib/sampleTermChanges.json "35", only where the sale still holds the earlier sample value); the one sample plan
        // revision rebuilt; "Vacant since" no later than the purchase on a unit vacant at purchase (E43); and last the
        // withdrawn sale (S8), on the asset with no sale, from its own valuation.
        let inp = withSampleTermChanges(d.inputs, d.id, { fromVersion: Math.max(fromVersion, 34) });
        // The listing date and sample tour the load had worked from the old start follow the new one (only where still the load's own).
        if (inp !== d.inputs && inp.dispositions) { const moved = withSampleSaleStartMoved(d.inputs.dispositions ?? [], inp.dispositions); if (moved !== inp.dispositions) inp = { ...inp, dispositions: moved }; }
        if (inp.businessPlan && inp.acquisitionDate && inp.acquisitionDate <= todayISO) {
          try { inp = refreshSamplePlan(inp, sampleFundPlanFor(inp, d.id, { todayISO })); } catch { /* the plan stays as it is */ }
        }
        inp = withSampleVacantSince(inp);
        inp = withSampleWithdrawnSale(inp, d.id, { valuations: marks35() });
        return inp === d.inputs ? d : { ...d, inputs: inp };
      };
      // 1.3.3.5.2.1 (version 36, open list E44): a sample lease that ended before today with nothing recorded after it
      // gets what happened (a renewal, a new tenant or a move-out: lib/sampleEndedLeases.js, as a fresh load makes
      // them), then the sample plan and its sample actuals are made again on the asset as it now is (R14, N9: as
      // lib/sampleFund.js does at the end of a fresh build). Only units with nothing recorded after their lease; the
      // plan and actuals only where still the sample's own. A sold asset is left as it is.
      const load36 = fromVersion < 36;
      const step36 = (d) => {
        if (!load36 || !(d.id.startsWith("sample-deal-") || isSampleVentureDeal(d.id))) return d;
        let v = withSampleEndedLeases(d.inputs, d.id, { todayISO });
        try {
          if (isSampleVentureDeal(d.id)) { const fresh = sampleVenturePlan(v, d.id, { todayISO }); v = refreshSampleActuals(refreshSamplePlan(v, fresh), fresh, { addMissing: true }); }
          else if (v.businessPlan && v.acquisitionDate && v.acquisitionDate <= todayISO) { const fresh = sampleFundPlanFor(v, d.id, { todayISO }); v = refreshSampleActuals(refreshSamplePlan(v, fresh), fresh); }
        } catch { /* the plan stays as it is */ }
        return v === d.inputs ? d : { ...d, inputs: v };
      };
      const withDocs = (d0) => step36(step35(withDocsCore(d0)));
      const built = withLoad35(cur.deals).map(withDocs);
      noteAudit(`Model Fund I sample data updated automatically (tenant credit, aged rent, sample documents and the terms they state, property managers, legal entities, GP partners${load35 ? "; business plans, prospects, market data, valuations and pipeline deals where the firm had none" : ""})`);
      setDealsOpen((prev) => withLoad35(prev).map(withDocs));
      // 1.2.2 (version 21): the closing calendar's added dates on the sample
      // purchases and sales in process, each worked out from the dates the
      // deal holds now and only where the date is blank.
      // 1.2.3 (version 22): the property description of each sample pipeline deal (only blank fields), and the detailed
      // underwriting of the one sample deal that has it (only when its underwriting has none).
      // 1.2.4 (version 23): the capital plan, loan terms and exit of the sample detailed underwriting (only when it has none).
      // Declared before version 22's step and queued after it by React, so a firm coming from before 22 gets the whole underwriting from that step.
      if (fromVersion < 23) {
        const rowsNow23 = latestData.current?.pipeline?.deals ?? cur.pipeline?.deals ?? [];
        setDealsOpen((prev) => prev.map((d) => (d.pipelineId ? withSamplePart2(d, rowsNow23.find((r) => r.id === d.pipelineId), sampleRemodel) : d)));
      }
      if (fromVersion < 22) {
        setPipeline((p) => (p?.deals?.some((d) => withSamplePropertyFacts(d) !== d) ? { ...p, deals: p.deals.map(withSamplePropertyFacts) } : p));
        const rowsNow22 = latestData.current?.pipeline?.deals ?? cur.pipeline?.deals ?? []; // the pipeline as it is (the sample deal with a detailed underwriting is one of Model Fund I's)
        setDealsOpen((prev) => prev.map((d) => (d.pipelineId ? withSampleDetail(d, rowsNow22.find((r) => r.id === d.pipelineId), sampleRemodel) : d)));
      }
      if (fromVersion < 21) {
        setPipeline((p) => (p?.deals?.some((d) => String(d.id).startsWith("sample-pl-") && withSampleMilestones(d) !== d) ? { ...p, deals: p.deals.map((d) => (String(d.id).startsWith("sample-pl-") ? withSampleMilestones(d) : d)) } : p));
        setDealsOpen((prev) => prev.map((d) => { const list = d.inputs?.dispositions ?? []; const next = list.map(withSampleSaleMilestones); return next.some((x, i) => x !== list[i]) ? { ...d, inputs: { ...d.inputs, dispositions: next } } : d; }));
      }
      // 1.2.5 (version 24), after version 21's dates (it reads them): one event of the user's kind on each sample purchase under contract and each sample sale in process (only when it has none).
      if (fromVersion < 24) {
        setPipeline((p) => (p?.deals?.some((d) => withSampleEvent(d) !== d) ? { ...p, deals: p.deals.map(withSampleEvent) } : p));
        setDealsOpen((prev) => prev.map((d) => { const list = d.inputs?.dispositions ?? []; const next = list.map(withSampleSaleEvent); return next.some((x, i) => x !== list[i]) ? { ...d, inputs: { ...d.inputs, dispositions: next } } : d; }));
      }
      // 1.2.6 (version 25): the sample underwritings' exit cap, 4.00% (the Underwriter's starting figure) to 5.00%, only where it is still 4.00%.
      if (fromVersion < 25) {
        setDealsOpen((prev) => prev.map((d) => withSampleExitCap(d, sampleRemodel)));
        // The IC memos' sample material: SIC codes on the sample tenants, loan quotes and a draft memo on the sample purchase, each sample offer's key terms from its offer letter, a draft memo on each sample sale with offers (each only where there is none).
        const today25 = todayLocalISO();
        setDealsOpen((prev) => prev.map((d) => { const a = withSampleSic(d); const list = a.inputs?.dispositions ?? []; const next = list.map((x) => withSampleSaleMemo(withSampleKeyTerms(x, d.id), today25)); return next.some((x, i) => x !== list[i]) ? { ...a, inputs: { ...a.inputs, dispositions: next } } : a; }));
        setPipeline((p) => (p?.deals?.some((d) => withSampleMemoRow(d, today25) !== d) ? { ...p, deals: p.deals.map((d) => withSampleMemoRow(d, today25)) } : p));
      }
      // 1.2.7 (version 26): the sold sample asset's lock history (one unlock for a correction, locked again), only where it has none.
      if (fromVersion < 26) setDealsOpen((prev) => prev.map(withSampleLockHistory));
      // 1.3.3.5.2 (version 35): the sample underwritings a firm made by pressing "Load Model Fund I" before 1.3.3.5.2 took the old 4.00% exit cap (B3b); the sample's 5.00%, only where still 4.00%.
      // 1.3.3.5.2.1 (version 36, open list R19): and the joint venture's two sample pipeline deals, which Screen underwrote (they keep Screen's id), only where still 4.00%; a fresh load now makes them at 5.00%.
      if (fromVersion < 36) setDealsOpen((prev) => prev.map((d) => withSampleExitCap(d, sampleRemodel)));
      // 1.2.11 (version 28): a valuation method on the sample assets (Value by method), only where the asset has none.
      if (fromVersion < 28) setDealsOpen((prev) => prev.map(withSampleValueMethod));
      // 1.2.14 (version 29): a made-up data service matched to the sample submarkets (Market Data: upload from a data service), only where the firm holds no file of that name.
      // 1.2.17 (version 30): the same made-up service gains sales comps, rent comps, submarket grades and local cap rates; a firm holding the earlier sample file gets it again, whole.
      // 1.3.3.5.2 (version 35, open list S7): and a made-up yearly NOI growth series, so a new deal's start from the firm's market data can be seen on the sample; again the file, whole.
      if (fromVersion < 35) setComps((c) => { const m = withSampleService(c?.market, { todayISO: todayLocalISO() }); return m === c?.market ? c : { ...c, market: m }; });
      // 1.2.20 (version 31): the sample pipeline deals' zip codes, on the rows and on their sample underwritings, only where there is none.
      if (fromVersion < 31) {
        setPipeline((p) => (p?.deals?.some((d) => withSampleZip(d) !== d) ? { ...p, deals: p.deals.map(withSampleZip) } : p));
        setDealsOpen((prev) => (prev.some((d) => withSampleModelZip(d) !== d) ? prev.map(withSampleModelZip) : prev));
      }
      // 1.2.21 (version 32): a planned refinance on one sample asset (Loan setup on the Debt tab), only where it has none.
      if (fromVersion < 32) setDealsOpen((prev) => (prev.some((d) => withSampleRefinance(d) !== d) ? prev.map(withSampleRefinance) : prev));
      // The marks an appraisal stands behind carry its source and appraiser (values unchanged).
      if (firstPass) setValuations((prev) => {
        const next = applySampleDocMarks(prev);
        for (const id of Object.keys(next)) for (const q of Object.keys(next[id] ?? {})) if (prev[id]?.[q] && prev[id][q].source !== "internal") next[id] = { ...next[id], [q]: prev[id][q] };
        return next;
      });
      // 1.1.26: the sample joint venture and separate account (their terms,
      // four assets, marks, outside GP partners and two pipeline deals),
      // each piece only where the firm does not have it.
      const ven = sampleVenturesFull({ deals: latestData.current?.deals ?? cur.deals, funds: latestData.current?.funds ?? cur.funds, valuations: latestData.current?.valuations ?? cur.valuations, gp: cur.gpPartners, pipeline: (latestData.current?.pipeline ?? cur.pipeline)?.deals ?? [] }, { baseInputs: DEFAULT_INPUTS, todayISO, toDeal: pipelineToDeal }, sampleVenturesToAdd);
      addSampleVentures(ven); // 1.1.27: before the save below, so they are stored before the uploads start
      // 1.1.35 (version 18): the sample pipeline deals' sample underwritings, only where they are missing.
      // 1.3.3.5.2 (version 35): and for the sample pipeline deals just added above (the rows are not in the saved data yet).
      const addUw = () => { if (fromVersion < 18 || pipelineAdded35) addSampleUnderwritings([...rows35(latestData.current?.pipeline?.deals ?? cur.pipeline?.deals ?? []), ...ven.pipeline], [...(latestData.current?.deals ?? cur.deals), ...ven.deals], { ...ven.funds, ...(latestData.current?.funds ?? cur.funds), [SAMPLE_FUND_NAME]: true }); };
      addUw();
      // 1.1.27: their documents are added with Model Fund I's, so the assets and portfolios just added are in the lists the documents are filed against.
      const allDeals = [...built, ...ven.deals.filter((d) => !built.some((x) => x.id === d.id))];
      const allFunds = { ...ven.funds, ...(latestData.current?.funds ?? cur.funds) };
      // 1.1.14: save the asset changes now, before the uploads (about a
      // minute). Left unsaved, moving to another tab showed the unsaved-changes
      // box, and Discard changes threw them away while the load carried on.
      await new Promise((r) => setTimeout(r, 900)); // after the unsaved-changes check has seen the new data
      for (let i = 0; i < 100 && dbSaving.current; i++) await new Promise((r) => setTimeout(r, 200)); // 1.1.31: a save already running is waited for, so this one is not skipped
      await saveRef.current?.();
      const { removeSupersededSampleDocs } = await import("@/lib/sampleDocs");
      // 1.1.33 (finding C4): the removal is recorded on its own. If an upload then fails, the version is not
      // stamped and the load runs again at the next open; without this record that run removed (and uploaded
      // again, under new ids) the sample documents the failed run had just added, at every open until it succeeded.
      const removedFor = terms.sampleDocsRemovedFor ?? 0;
      const replaced = removedFor >= SAMPLE_DATA_VERSION ? 0 : (await removeSupersededSampleDocs(l.id, { fromVersion, fundName: SAMPLE_FUND_NAME })).total; // earlier sample documents, sale documents and leases, by their file names
      if (removedFor < SAMPLE_DATA_VERSION) {
        setFunds((prev) => (prev[SAMPLE_FUND_NAME] ? { ...prev, [SAMPLE_FUND_NAME]: { ...prev[SAMPLE_FUND_NAME], sampleDocsRemovedFor: SAMPLE_DATA_VERSION } } : prev));
        await new Promise((r) => setTimeout(r, 900));
        for (let i = 0; i < 100 && dbSaving.current; i++) await new Promise((r) => setTimeout(r, 200));
        await saveRef.current?.();
      }
      const { addSampleDocuments, addSampleGpPartners } = await import("@/lib/sampleDocs");
      const docs = await addSampleDocuments({
        workspaceId: l.id, email, deals: allDeals, funds: allFunds,
        onSale: (dealId, sale) => updateDealInputs(dealId, (inp) => ({ ...inp, dispositions: [...(inp.dispositions ?? []), sale] })),
        onProgress: (x) => setSampleDocMsg(`Updating the Model Fund I sample data… ${x}`),
      });
      const gpr = await addSampleGpPartners({ workspaceId: l.id, email, gp: ven.gp, funds: allFunds, onProgress: (x) => setSampleDocMsg(`Updating the Model Fund I sample data… ${x}`) });
      // The agreements are switched on (user, 11/27): each one Claude's
      // abstract gives complete terms for is saved as checked, and the
      // fund's GP parties are rebuilt from them.
      const { agreementFromAbstract } = await import("@/lib/gpPartners");
      let gp = gpr.gp, switched = 0;
      // 1.1.31: only the sample agreements (by file name, in a sample portfolio). An agreement of the firm's own that is waiting to be checked is left for a person to check.
      const samplePortfolios = [SAMPLE_FUND_NAME, ...SAMPLE_VENTURE_NAMES].map((n) => n.toLowerCase());
      const isSampleAgreement = (x) => samplePortfolios.includes(String(x.fund_name ?? "").toLowerCase()) && (x.files ?? []).some((f) => (gpr.sampleFiles ?? []).includes(String(f.name ?? "").trim().toLowerCase()));
      for (const d of (await listDealDocs(l.id)).filter((x) => x.abstract?.doc_type === "gp_agreement" && isSampleAgreement(x))) {
        if ((gp.agreements ?? []).some((a) => a.docId === d.id)) continue;
        const draft = agreementFromAbstract(d.abstract, { gp, funds: allFunds, deals: allDeals, docId: d.id, fileName: d.files?.[0]?.name ?? "" });
        // 1.1.27: an agreement already on the list with no document (the joint venture's and separate account's, added as records in 1.1.26) is linked to its document.
        const bare = draft && (gp.agreements ?? []).find((a) => !a.docId && a.partnerId === draft.partnerId && a.portfolio === draft.portfolio && (a.dealId || null) === (draft.dealId || null) && a.effective === draft.effective);
        if (bare) gp = { ...gp, agreements: gp.agreements.map((a) => (a.id === bare.id ? { ...a, docId: d.id, fileName: d.files?.[0]?.name ?? "" } : a)) };
        const dup = draft && (gp.agreements ?? []).some((a) => a.partnerId === draft.partnerId && a.portfolio === draft.portfolio && (a.dealId || null) === (draft.dealId || null) && a.effective === draft.effective);
        if (!draft || dup) continue;
        const r = saveAgreement(gp, draft, { by: email ?? "" });
        if (!r.error) { gp = r.gp; switched++; }
      }
      // 1.1.31: merged into the list as it is now. A partner or agreement added or changed during the uploads is kept; the load adds what is missing and updates only what is still as it was at the start.
      setGpPartners((prev) => mergeGpPartners(cur.gpPartners, prev, gp));
      addSampleVentures(ven); // again, in case the data was reloaded during the uploads (adds only what is missing)
      addUw();
      const failed = [...docs.failed, ...gpr.failed];
      // 1.1.14: the asset changes are applied again here, to whatever the
      // assets are now, in case they were discarded or reloaded during the
      // uploads (on the firm's live data, 11/27, version 3 saved the fund's
      // terms but not the nine assets'). withDocs only fills what is empty,
      // so applying it twice changes nothing more.
      setDealsOpen((prev) => withLoad35(prev).map(withDocs));
      // The version is recorded only when everything went in; otherwise the next open tries again.
      // 1.1.22: the fund-level sample records (capital activity, the original
      // plan and its targets, sell / hold decisions, an impact scenario, an
      // issued report) and the firm's sample benchmark series. Each is made
      // by the function its tab calls, from the assets as they are now, and
      // only where the fund has none.
      const now = latestData.current ?? cur;
      const dealsNow = withLoad35(now.deals ?? cur.deals).map(withDocs);
      // 1.3.1 (version 33): a workflow in use on each sample pipeline deal and sample sale in progress, only where it has none.
      // Here, at the end, on the deals and sales as they are now: the sales and the venture's deals are added during the load above.
      if (fromVersion < 33 || pipelineAdded35) setWorkflows((w) => withSampleWorkflows(w, { pipelineDeals: rows35(now.pipeline?.deals ?? cur.pipeline?.deals ?? []), deals: dealsNow, todayISO })); // 1.3.3.5.2: and when the sample pipeline deals were added in this load
      // 1.3.3.5.2 (version 35, open list E2b): the sample peer rows for vintage years added to the sample files since (only on a series that is still the sample's own).
      const vintage35 = (b) => (load35 ? withSampleVintageRows(b) : b);
      const benchmarksNow = vintage35(withSampleBenchmarks(now.comps?.benchmarks, { todayISO }));
      if (benchmarksNow !== now.comps?.benchmarks) setComps((c) => ({ ...c, benchmarks: withSampleBenchmarks(c?.benchmarks, { todayISO }) }));
      if (fromVersion < 35) setComps((c) => { const b = withSampleVintageRows(c?.benchmarks); return b === c?.benchmarks ? c : { ...c, benchmarks: b }; });
      const cand = samplePipelineCandidate(fromVersion < 36 ? dealsNow.map((d) => withSampleExitCap(d, sampleRemodel)) : dealsNow, now.pipeline?.deals); // with the exit cap step above (version 35)
      const fundRecords = (t) => { try { return sampleFundData(dealsNow, t, { todayISO, valuations: applySampleDocMarks(now.valuations ?? {}), curve: effectiveCurve(baseCurveRef.current, anchorToLive, live), candidates: cand ? [cand] : [], benchmarks: benchmarksNow }); } catch { return {}; } };
      setFunds((prev) => {
        const t = { ...applyAgreements({ ...DEFAULT_FUND_TERMS, ...(prev[SAMPLE_FUND_NAME] ?? {}), name: SAMPLE_FUND_NAME }, SAMPLE_FUND_NAME, gp), ...sampleFundTermsPatch(prev[SAMPLE_FUND_NAME] ?? {}, { keepExisting: true, addMissing: fromVersion < SAMPLE_LIMITS_SINCE }), ...((prev[SAMPLE_FUND_NAME]?.entities ?? []).length ? {} : { entities: sampleEntities() }), ...(credit.delinquency && sameData(prev[SAMPLE_FUND_NAME]?.delinquency ?? null, terms.delinquency ?? null) ? { delinquency: credit.delinquency } : {}) }; // 1.1.31: the aged receivables only where they are still what they were at the start (a file uploaded during the load is kept)
        // 1.1.28: the joint venture's and separate account's aged receivables and last quarter's distribution proposal, each only where the portfolio has none.
        // 1.1.29: and what New Portfolio Setup records (the investor, target return, agreement dates and restrictions), each only where the portfolio has none.
        // 1.1.32 (version 16): sample records saved with the old loan figures (capital activity, the original plan and its targets, the issued report, distribution proposals) are rebuilt by the same builders; only the sample's own records, by id or author.
        const ventureCurve = effectiveCurve(baseCurveRef.current, anchorToLive, live);
        const venRecords = Object.fromEntries(SAMPLE_VENTURE_NAMES.filter((n) => prev[n]).map((n) => { try {
          // 1.3.3.5.2 (version 35, E32): the commitments the regenerated sample agreements state ($85M and $30M), only where the portfolio still holds the earlier sample figure.
          const was = load35 ? withSampleCommitments(prev[n], n) : prev[n];
          const withNew = { ...withSampleSetupTerms(was, n), ...sampleVentureFundData(n, dealsNow, was, { todayISO, curve: ventureCurve }) };
          // 1.3.3.5.2 (version 35): and again, for the commitments, the sold asset's hold and the plans rebuilt above.
          return [n, load36 ? refreshSampleFundRecords(withNew, sampleVentureFundData(n, dealsNow, withoutSampleRecords(was), { todayISO, curve: ventureCurve })) : withNew]; // 1.3.3.5.2.1: and for version 36's leases
        } catch { return [n, prev[n]]; } }));
        let mf = { ...t, ...fundRecords(t) };
        // 1.1.33 (version 17): and for the figures 1.1.33 redefined (the gross multiple, the value of an asset held at cost, occupancy and WALT in the issued report).
        // 1.3.3.5.2 (version 35): and again (the stored sample issued report and Portfolio Impact scenario held figures from before 1.3.3.5.1 and 1.3.3.5.2);
        // then the sample capital record from the assets as they are now, the test scenario's too (E30, E31: lib/sampleFundData.js).
        // 1.3.3.5.2.1 (version 36): and again, for the leases recorded and the plans made again above.
        if (load36) { try { mf = refreshSampleFundRecords(mf, fundRecords(withoutSampleRecords(t))); } catch { /* the records stay as they are */ } }
        if (load36) { try { mf = withSampleCapitalRecord(mf, [...dealsNow, ...(latestData.current?.savedDeals ?? cur.savedDeals ?? [])], { todayISO }); } catch { /* the record stays as it is */ } }
        // 1.1.37 (version 20): Rent Delinquency's sample status, next step and notes for each tenant past due in the three sample portfolios, only for a tenant with none.
        if (fromVersion < 20) {
          const dealsIn = (n) => dealsNow.filter((d) => d.inputs?.fundName === n);
          try { mf = withSampleDelinquencyWork(SAMPLE_FUND_NAME, mf, dealsIn(SAMPLE_FUND_NAME), { todayISO }); } catch { /* left as it is */ }
          for (const n of Object.keys(venRecords)) { try { venRecords[n] = withSampleDelinquencyWork(n, venRecords[n], dealsIn(n), { todayISO }); } catch { /* left as it is */ } }
        }
        return { ...prev, ...venRecords, [SAMPLE_FUND_NAME]: { ...mf, ...(failed.length ? {} : { sampleDataVersion: SAMPLE_DATA_VERSION }) } };
      });
      setTimeout(() => saveRef.current?.(), 1500); // after the unsaved-changes check has seen the new data
      setRecordNotice(failed.length
        ? `Model Fund I sample data: ${failed.length} item${failed.length === 1 ? "" : "s"} couldn't be added (${failed[0].error}); it will try again the next time you open Baywise.`
        : `Model Fund I sample data updated: tenant credit and aged rent, ${docs.done.length} sample document${docs.done.length === 1 ? "" : "s"} and ${gpr.done.length} GP agreement${gpr.done.length === 1 ? "" : "s"} added${replaced ? `, ${replaced} earlier sample document${replaced === 1 ? "" : "s"} and lease${replaced === 1 ? "" : "s"} replaced` : ""}${switched ? `; ${switched} GP agreement${switched === 1 ? "" : "s"} switched on` : ""}. See Tenant Credit and Finance → GP Partners.`);
    } catch (e) {
      setRecordNotice(`Model Fund I sample data couldn't be updated (${e.message || e}); it will try again the next time you open Baywise.`);
    } finally {
      setSampleDocMsg("");
    }
  }
  const sampleSyncKey = session && dbLink?.id && dbLink.role === "owner" ? dbLink.id : null;
  useEffect(() => {
    if (!sampleSyncKey || sampleSyncRan.current) return;
    // Automated browser tests opt in (window.__baywiseSampleSync), so the other suites keep their fixtures.
    if (typeof navigator !== "undefined" && navigator.webdriver && !window.__baywiseSampleSync) return;
    const t = setTimeout(() => { if (!sampleSyncRan.current) { sampleSyncRan.current = true; syncSampleData(); } }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleSyncKey]);

  // Sample data → Add sample GP partners (1.1.10): the fictional partners and
  // their agreement PDFs with Claude's abstracts, to check in GP Partners.
  async function handleAddSampleGpPartners() {
    if (!requireEdit()) return;
    if (!(session && dbLink?.id)) { window.alert("Sign in to the firm first: the agreements are stored in the database."); return; }
    const { addSampleGpPartners } = await import("@/lib/sampleDocs");
    setSampleDocMsg("Adding sample GP partners…");
    try {
      const r = await addSampleGpPartners({ workspaceId: dbLink.id, email: session?.user?.email ?? null, gp: gpPartners, funds, onProgress: (x) => setSampleDocMsg(`Adding sample GP partners… ${x}`) });
      setGpPartners(r.gp);
      setSampleDocMsg("");
      setActiveTab("gppartners");
      window.alert(`Added ${r.done.length} sample GP agreement${r.done.length === 1 ? "" : "s"}${r.skipped.length ? ` (${r.skipped.length} already uploaded)` : ""}. Check and save their terms in Finance → GP Partners.${r.failed.length ? `\n\n${r.failed.length} couldn't be added: ${r.failed.map((f) => f.error).join("; ")}` : ""}`);
    } catch (e) {
      setSampleDocMsg("");
      window.alert(`Couldn't add the sample GP partners: ${e.message || e}`);
    }
  }

  // Finance → GP Partners (user, 11/26, 1.1.10): add a partner; save (check)
  // an agreement, which rebuilds its portfolio's parties from every checked
  // agreement there; remove one. Each returns an error message or nothing.
  function handleAddGpPartner(name) {
    if (!requireEdit()) return "View only.";
    const r = addPartner(gpPartners, name, { by: session?.user?.email ?? "" });
    if (r.error) return r.error;
    setGpPartners(r.gp);
    return null;
  }
  const reapplyPartners = (gp, portfolio) => setFunds((prev) => ({ ...prev, [portfolio]: applyAgreements({ ...DEFAULT_FUND_TERMS, ...(prev[portfolio] ?? {}), name: portfolio }, portfolio, gp) }));
  function handleSaveGpAgreement(a) {
    if (!requireEdit()) return "View only.";
    const r = saveAgreement(gpPartners, a, { by: session?.user?.email ?? "" });
    if (r.error) return r.error;
    setGpPartners(r.gp);
    reapplyPartners(r.gp, a.portfolio);
    return null;
  }
  function handleRemoveGpAgreement(id) {
    if (!requireEdit()) return;
    const a = gpPartners.agreements.find((x) => x.id === id);
    const gp = removeAgreement(gpPartners, id);
    setGpPartners(gp);
    if (a) reapplyPartners(gp, a.portfolio);
  }

  // Sample data → Add sample tenant credit and aged rent (user, 11/26, 1.1.8).
  function handleAddSampleCredit() {
    if (!requireEdit()) return;
    const todayISO = todayLocalISO();
    const r = addSampleCredit(deals, { todayISO, funds, fundName: SAMPLE_FUND_NAME });
    const ids = Object.keys(r.updates);
    if (!ids.length) { window.alert("Load Model Fund I first: the sample tenant credit is for its assets."); return; }
    noteAudit(`Added sample tenant credit (${r.counts.records} records, ${r.counts.flags} flag, ${r.counts.screenings} prospect screenings)${r.delinquency ? " and a sample aged receivables report" : ""}`);
    setDeals((prev) => prev.map((d) => (r.updates[d.id] ? { ...d, inputs: mergeCreditUpdate(d.inputs, r.updates[d.id]) } : d)));
    if (r.delinquency) setFunds((prev) => ({ ...prev, [SAMPLE_FUND_NAME]: { ...(prev[SAMPLE_FUND_NAME] ?? {}), delinquency: r.delinquency } }));
    window.alert(`Added sample tenant credit to ${ids.length} sample assets${r.delinquency ? " and a sample aged receivables report to Model Fund I" : " (Model Fund I has aged receivables of its own; those are kept)"}. See Asset Management → Tenant Credit and the risk report.`);
  }

  // Sample data → Add sample business plans (user, 11/25, 1.1.2): a fictional
  // plan and monthly actuals for each Model Fund I asset; Route 9 runs At Risk
  // and Harbor Light Off Plan, so the Asset Watch List has something to show.
  function handleAddSamplePlans() {
    if (!requireEdit()) return;
    const r = addSamplePlans(deals, { todayISO: todayLocalISO() });
    const ids = Object.keys(r.updates);
    if (!ids.length) { window.alert(r.skipped.length ? `Every sample asset already has a business plan with actuals (${r.skipped.join(", ")}); nothing was changed.` : "Load Model Fund I first: the sample business plans are for its assets."); return; }
    const fresh = ids.length - r.actualsOnly.length;
    noteAudit(`Added sample business plans and actuals: ${fresh} new plan${fresh === 1 ? "" : "s"}, sample actuals on ${r.actualsOnly.length} existing plan${r.actualsOnly.length === 1 ? "" : "s"}`);
    setDeals((prev) => prev.map((d) => (r.updates[d.id] ? { ...d, inputs: { ...d.inputs, businessPlan: r.updates[d.id] } } : d)));
    window.alert([
      fresh ? `Added sample business plans to ${fresh} sample asset${fresh === 1 ? "" : "s"}.` : "",
      r.actualsOnly.length ? `Added sample actuals to the existing plans on ${r.actualsOnly.length} asset${r.actualsOnly.length === 1 ? "" : "s"} (the plans themselves are unchanged).` : "",
      r.skipped.length ? `Left ${r.skipped.join(", ")} alone (plans with actuals).` : "",
    ].filter(Boolean).join(" "));
  }

  // Sample data → Add sample prospects (user, 11/25, 1.1.2): a fictional
  // leasing pipeline for every Model Fund I asset (prospects on the vacant
  // units, a renewal each), and the asset's rent comps where it has none.
  function handleAddSampleLeasing() {
    if (!requireEdit()) return;
    const r = addSampleLeasing(deals, { todayISO: todayLocalISO() });
    if (!r.counts.assets) { window.alert("Load Model Fund I first: the sample prospects are for its assets."); return; }
    noteAudit(`Added sample leasing prospects (${r.counts.prospects}) to ${r.counts.assets} sample assets${r.counts.comps ? ` and ${r.counts.comps} rent comps` : ""}`);
    setDeals((prev) => prev.map((d) => (r.updates[d.id] ? { ...d, inputs: { ...d.inputs, ...r.updates[d.id] } } : d)));
    window.alert(`Added ${r.counts.prospects} sample prospects on ${r.counts.assets} sample assets${r.counts.comps ? `, and ${r.counts.comps} rent comps on assets that had none` : ""}.`);
  }

  // Sample data → Add sample marks and market data (user, 11/25, 1.1.5): a
  // fictional submarket per Model Fund I asset (each asset tagged to it) and
  // quarterly marks after each asset's first six months.
  function handleAddSampleMarket() {
    if (!requireEdit()) return;
    const r = addSampleMarketAndMarks({ market: comps?.market, valuations, deals, todayISO: todayLocalISO() });
    if (!r.counts.submarkets) { window.alert("Load Model Fund I first: the sample market data is for its assets."); return; }
    noteAudit(`Added sample market data (${r.counts.submarkets} submarkets, ${r.counts.stats} quarters of statistics) and ${r.counts.marks} sample valuations`);
    setComps((c) => ({ ...c, market: r.market }));
    setValuations((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(r.valuations).filter((id) => id.startsWith("sample-deal-")).map((id) => [id, r.valuations[id]])) }));
    setDeals((prev) => prev.map((d) => (r.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: r.tags[d.id] } } : d)));
    window.alert(`Added ${r.counts.submarkets} sample submarkets with ${r.counts.stats} quarters of statistics (${r.counts.tagged} assets tagged) and ${r.counts.marks} sample valuation${r.counts.marks === 1 ? "" : "s"}. Assets are held at cost for their first six months, so newer assets have no valuations yet.`);
  }

  function handleClearTest() {
    if (!requireEdit()) return;
    noteAudit("Cleared test and sample data");
    setDealsOpen((prev) => {
      const next = prev.filter((d) => !d.id.startsWith("test-") && !d.id.startsWith("sample-deal-"));
      return next.length > 0 ? next : [linkedDeal()];
    });
    setActiveDealId((prev) => (prev.startsWith("test-") || prev.startsWith("sample-deal-") ? deals.find((d) => !d.id.startsWith("test-") && !d.id.startsWith("sample-deal-"))?.id ?? "deal-1" : prev));
    setSavedDeals((prev) => prev.filter((d) => !d.id.startsWith("test-") && !d.id.startsWith("sample-")));
    // 1.3.3.5.2 (E31): with the test and sample assets gone, their rows leave the sample capital record (only the sample's own rows).
    const todayISO = todayLocalISO(), left = [...deals, ...savedDeals].filter((d) => !d.id.startsWith("test-") && !d.id.startsWith("sample-"));
    setFunds((prev) => { const t = prev[SAMPLE_FUND_NAME], next = t ? withSampleCapitalRecord(t, left, { todayISO }) : t; return next === t ? prev : { ...prev, [SAMPLE_FUND_NAME]: next }; });
  }

  // Firm-wide header strip (consolidated; owned assets only).
  const firm = firmSummary(fundDeals, valuations, viewFunds, { todayISO: todayLocalISO() });
  const FIGURE_TABS = { aum: "fundsummary", sf: "assets", assets: "assets", tenants: "credit", occupancy: "units" };
  const firmItems = [
    { key: "aum", label: "Assets under management", value: fmtAum(firm.aum) },
    { key: "sf", label: "Square feet", value: Math.round(firm.sf).toLocaleString("en-US") },
    { key: "assets", label: "Assets", value: String(firm.assets), sub: `across ${firm.funds} portfolio${firm.funds === 1 ? "" : "s"}` },
    { key: "tenants", label: "Tenants", value: firm.tenants.toLocaleString("en-US") },
    { key: "occupancy", label: "Occupancy", value: isFinite(firm.occupancy) ? `${firm.occupancy.toFixed(1)}%` : "—" },
  ];

  // NY Fed live SOFR panel: shown at the top of the Debt tab (11/23); the
  // rates still load app-wide for every deal's forward curve.
  const liveRatesPanel = (
  <div className="mb-4" data-testid="sofr-panel">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs text-gray-600">
      <span className="flex items-center gap-1.5 font-semibold text-gray-800">
        <span className={`w-2 h-2 rounded-full ${liveStatus === "ok" ? "bg-emerald-500" : liveStatus === "loading" ? "bg-gray-300" : "bg-red-500"}`} />
        NY Fed live
      </span>
      {liveStatus === "ok" && live ? (
        <>
          {live.sofr && (
            <span>
              SOFR <span className="font-semibold text-gray-900 tabular-nums">{live.sofr.rate.toFixed(2)}%</span>{" "}
              <span className="text-gray-500">({fmtISODate(live.sofr.date)})</span>
            </span>
          )}
          {live.avg30 && (
            <span>
              30D avg SOFR <span className="font-semibold text-gray-900 tabular-nums">{live.avg30.rate.toFixed(5)}%</span>{" "}
              <span className="text-gray-500">({fmtISODate(live.avg30.date)})</span>
            </span>
          )}
        </>
      ) : liveStatus === "loading" ? (
        <span className="text-gray-500">Loading…</span>
      ) : (
        <span className="text-gray-700">Live rates could not be reached just now; using the curve as published.</span>
      )}
      <span className="text-gray-300">|</span>
      <span>
        Forward curve: {baseCurve.source} as of <span className="font-medium text-gray-800">{fmtISODate(baseCurve.asOf)}</span>
        {curveShiftBp != null && (
          <span className="text-gray-500">
            {" "}· live 30D avg {curveShiftBp >= 0 ? "+" : "−"}{Math.abs(curveShiftBp).toFixed(1)} bp vs. curve start
          </span>
        )}
      </span>
      <label className={`flex items-center gap-1.5 ${live?.avg30 ? "" : "opacity-40"}`}>
        <input
          type="checkbox"
          checked={anchorToLive}
          disabled={!live?.avg30}
          onChange={(e) => handleAnchorToggle(e.target.checked)}
        />
        Shift curve to live rate
      </label>
      <button
        type="button" data-edit
        onClick={() => loadLiveRates().then((r) => r && applyCurveToDeals(effectiveCurve(baseCurve, anchorToLive, r)))}
        className="ml-auto text-blue-600 hover:text-blue-700 font-medium"
      >
        Refresh
      </button>
    </div>
  </div>
  );

  // Setup & Maintenance (under Functions on every page, 11/24).
  const setupActions = [
      { label: "New asset", primary: true, disabled: locked, run: () => { handleAddDeal(); setPanelOpen(true); } },
      { label: "New Portfolio Setup", disabled: locked || !canNewPortfolio, reason: canNewPortfolio ? null : adminOnlyReason("set up a portfolio"), run: () => setFundEditor({ mode: "new" }) },
      { label: "Edit asset", kind: "select", placeholder: "Edit asset…", options: deals.filter((d) => !scope || d.inputs.fundName === scope).sort((x, y) => (x.inputs.propertyName || "").localeCompare(y.inputs.propertyName || "")).map((d) => ({ value: d.id, label: `${d.inputs.propertyName || "Unnamed deal"}${d.inputs.fundName ? ` · ${d.inputs.fundName}` : " · pipeline"}` })), run: (id) => { setActiveDealId(id); setPanelOpen(true); } },
      { label: "Edit portfolio", kind: "select", placeholder: "Edit portfolio…", options: Object.keys(funds).filter((n) => !scope || n === scope).sort().map((n) => ({ value: n, label: fundOptionLabel(n, funds) })), run: (name) => setFundEditor({ mode: "edit", name }) },
      { label: "Upload rent roll", section: "records", title: "Rent Roll tab: upload a rent roll for the asset", run: () => setActiveTab("units") },
      { label: "Upload Yardi actuals", section: "records", title: "Asset Business Plan tab: upload monthly actuals", run: () => setActiveTab("plan") },
      { label: "Import valuations", section: "records", title: "Valuation tab: import quarterly valuations", run: () => setActiveTab("valuations") },
      { label: "Record capital activity", section: "records", title: "Portfolio Return tab: capital calls, distributions and line draws", run: () => setActiveTab("fund") },
      { label: "New report", section: "records", title: "Reports tab: quarterly and risk reports", run: () => setActiveTab("reports") },
    ];

  // Home (user, 11/24): save any unsaved edits, then go to the landing page.
  // If the save doesn't go through, ask before leaving (the edits stay in
  // this window either way and save when the database is reachable).
  // Leaving a page with unsaved changes (user, 11/24): ask first. OK saves,
  // then goes on; Cancel stays. If the save fails, ask again before leaving.
  // 1.2.22 (user, 12/1: "add a refresh button to every page to bring the user back to the default view. Keep the prompt
  // to ask them to save their work"): the page as it opens. The screen is drawn afresh (first inner tab, filters and
  // sorting cleared, panels closed, top of the page); the tab, the portfolio and the asset chosen stay, and no data changes.
  const [viewKey, setViewKey] = useState(0);
  async function resetView() {
    if (!(await confirmLeave("this view"))) return;
    setPanelOpen(false);
    setViewKey((k) => k + 1);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }
  async function confirmLeave(where = "this page") {
    // A save already under way isn't "unsaved": let it finish without asking.
    for (let i = 0; i < 100 && dbSaving.current; i++) await new Promise((r) => setTimeout(r, 100));
    const l = dbLinkRef.current;
    if (!(l && session && l.role !== "viewer" && (l.dirty || dbSaving.current))) return true;
    // 1.1.12 (user, 11/27): three choices, so you're never stuck: save and
    // go on, discard the unsaved changes and go on, or stay. (Automated
    // browser tests keep the plain OK / Cancel prompt unless they ask for this one.)
    const useModal = !(typeof navigator !== "undefined" && navigator.webdriver) || (typeof window !== "undefined" && window.__baywiseLeaveModal);
    const choice = useModal
      ? await new Promise((resolve) => setLeaveAsk({ where, resolve }))
      : window.confirm(`You have unsaved changes. Save them before you leave ${where}?\n\nOK saves and continues. Cancel stays here.`) ? "save" : "stay";
    setLeaveAsk(null);
    if (choice === "stay") return false;
    if (choice === "discard") {
      try {
        // Reload what is saved: the unsaved edits are dropped.
        await openFirm(l);
        return true;
      } catch (e) {
        return window.confirm(`Couldn't reload the saved data (${e.message || e}). Leave anyway? Your unsaved changes stay in this window.`);
      }
    }
    try { await saveToDbNow(true, true); } catch { /* checked below */ }
    const after = dbLinkRef.current;
    if (after?.dirty || after?.conflict || after?.error) {
      return window.confirm(`Your changes ${after?.conflict ? "conflict with a newer version someone else saved" : after?.error ? `couldn't be saved (${after.error})` : "aren't saved yet"}. Leave anyway? They stay in this window; use Save changes to try again.`);
    }
    return true;
  }
  // 1.2.6: the Closing Calendar opens on purchases from Acquisitions and on sales from Dispositions; from Home, on all of them.
  const [calStartAll, setCalStartAll] = useState(false);
  // 1.2.6: the deal whose IC memos are open ({ side: "acq", rowId } or { side: "disp", dealId, saleId }).
  const [memoFor, setMemoFor] = useState(null);
  // 1.2.10: Chat. The database says whether this person may use it (chat_gate); nobody else sees the box.
  const [chatState, setChatState] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDocs, setChatDocs] = useState(null);
  const chatFirm = session && dbLink?.id ? dbLink.id : null;
  const refreshChat = useCallback(() => { if (chatFirm) chatGate(chatFirm).then(setChatState).catch(() => setChatState(null)); }, [chatFirm]);
  useEffect(() => {
    let stop = false;
    Promise.resolve(chatFirm ? chatGate(chatFirm) : null).then((g) => { if (!stop) setChatState(g); }).catch(() => { if (!stop) setChatState(null); });
    return () => { stop = true; };
  }, [chatFirm]);
  const chatShown = !viewerOnly && !!chatFirm && !!chatState && (chatState.allowed || chatState.reason === "limit_reached");
  // The documents Chat may list are the Document Library's own rows, read as this person when Chat opens.
  useEffect(() => {
    if (!chatOpen || !chatFirm) return;
    let stop = false;
    Promise.all([listDealDocs(chatFirm), listLeases(chatFirm)])
      .then(([docs, leases]) => { if (!stop) setChatDocs(libraryRows({ docs, leases, deals: libraryDeals, funds, resolve: resolveFund })); })
      .catch(() => { if (!stop) setChatDocs(null); });
    return () => { stop = true; };
  }, [chatOpen, chatFirm, libraryDeals, funds, resolveFund]);
  const chatCurve = useMemo(() => effectiveCurve(baseCurve, anchorToLive, live), [baseCurve, anchorToLive, live]);
  const chatCtx = useMemo(() => ({
    todayISO: todayLocalISO(), scopeName: scope || "", funds, deals: firmFundDeals, valuations, pipeline: pipeline?.deals ?? [], curve: chatCurve,
    canSeeRisk: !roleLocked, phone: phoneLock, documents: chatDocs, email: session?.user?.email ?? "", roleWord: dbLink?.role ? roleWord(dbLink.role) : "",
  }), [scope, funds, firmFundDeals, valuations, pipeline, chatCurve, roleLocked, phoneLock, chatDocs, session, dbLink]);
  // 1.2.9: a report listed in the Library opens on the Reports screen, on its portfolio, report and quarter.
  const [reportTarget, setReportTarget] = useState(null);
  const openReport = (target) => {
    if (target?.fund && workingOptions.some((o) => o.value === target.fund)) setWorkingOn(target.fund);
    setReportTarget({ ...target, nonce: `${Date.now()}` });
    setActiveTab("reports");
  };
  // 1.3.2: an item opened from a list (Home, a function's home page, the Closing Calendar) names its asset, so its page
  // opens on that asset. With "All portfolios" chosen a page that asks for a portfolio first would stop on the question,
  // and a function's home page lists every portfolio whatever is chosen: in both cases "Working on:" moves to the
  // asset's own portfolio (as a report opened from the Library does, 1.2.9). The person chose the asset; nothing is guessed.
  const openDealPage = (id, tab, go) => {
    const d = deals.find((x) => x.id === id);
    if (d) {
      setActiveDealId(id);
      const f = resolveFund(d.inputs.fundName);
      // Only where the page would otherwise ask or show another portfolio: a firm with one portfolio stays on "All portfolios".
      const asks = !scope && PORTFOLIO_FIRST_TABS.has(tab) && workingOptions.filter((o) => o.value).length > 1;
      if (f && f !== scope && workingOptions.some((o) => o.value === f) && (scope || asks)) setWorkingOn(f);
    }
    go(tab);
  };
  const openMemo = (target) => { setMemoFor({ ...target, from: activeTab }); setActiveTab("icmemo"); }; // 1.2.7: Back returns to the tab it was opened from
  async function goTab(id, opts) {
    setNavOpen(false); // 1.2.0: the phone menu closes once a tab is picked
    if (id === activeTab) return;
    if (!(await confirmLeave())) return;
    setCalStartAll(opts?.calendarAll === true);
    setActiveTab(id);
  }
  async function goHome() {
    setNavOpen(false);
    setPanelOpen(false);
    if (!(await confirmLeave())) return;
    setOpenArea("");
    setActiveTab("home");
  }
  // 1.2.5: an event added on the Closing Calendar is kept on its deal: the pipeline deal for a purchase, the sale for a sale.
  function setCalendarEvents(row, fn, note) {
    if (!row || !requireEdit()) return;
    if (row.kind === "purchase") setPipeline((p) => ({ ...p, deals: (p?.deals ?? []).map((d) => (d.id === row.pipelineId ? { ...d, calendarEvents: fn(d.calendarEvents ?? []) } : d)) }));
    else setDeals((prev) => prev.map((d) => (d.id === row.dealId ? { ...d, inputs: { ...d.inputs, dispositions: (d.inputs.dispositions ?? []).map((s) => (s.id === row.saleId ? { ...s, calendarEvents: fn(s.calendarEvents ?? []) } : s)) } } : d)));
    noteAudit(note);
  }
  // 1.2.4: Sign out, from the bar (everyone) and from the database panel.
  // 1.2.8: thenSignIn opens the sign-in form again afterwards ("Sign in with a different account").
  async function handleSignOut(thenSignIn = false) {
    // 1.1.31: sign out only once everything is saved. A save already
    // running is waited for; a failed save asks before going on.
    try {
      for (let i = 0; i < 50 && dbSaving.current; i++) await new Promise((r) => setTimeout(r, 200));
      await saveToDbNow();
      for (let i = 0; i < 50 && (dbSaving.current || dbLinkRef.current?.dirty); i++) { await new Promise((r) => setTimeout(r, 200)); if (!dbSaving.current && dbLinkRef.current?.dirty) await saveToDbNow(); }
      if (dbLinkRef.current?.dirty && dbLinkRef.current.role !== "viewer") throw new Error("not saved");
    } catch {
      if (!window.confirm("Your latest changes could not be saved. Sign out anyway and lose them?\n\nOK signs out. Cancel stays signed in so you can try Save changes again.")) return;
    }
    await signOut();
    try { if (thenSignIn === true) sessionStorage.setItem(SIGN_IN_AGAIN, "1"); } catch { /* no storage: the person taps Sign in */ }
    // Clear the workspace from the screen: nothing stays in the browser.
    window.location.reload();
  }
  // "Saved ✓" for a few seconds after each save.
  const [justSaved, setJustSaved] = useState(false);
  const lastSavedAt = dbLink?.savedAt ?? null;
  useEffect(() => {
    if (!lastSavedAt) return;
    setJustSaved(true);
    const t = setTimeout(() => setJustSaved(false), 3000);
    return () => clearTimeout(t);
  }, [lastSavedAt]);
  // "All portfolios" on a one-portfolio screen, in a firm with more than one portfolio: ask which.
  const needsChoice = !scope && PORTFOLIO_FIRST_TABS.has(activeTab) && workingOptions.filter((o) => o.value).length > 1;
  // 1.3.2: then, on a page that shows one asset, which asset (never one picked quietly). Not asked when there is only one.
  const needsAsset = !needsChoice && ONE_ASSET_TABS.has(activeTab) && viewDeals.length > 1 && pickedDealId !== activeDealId;
  const areaOf = (id) => TAB_GROUPS.find((g) => g.tabs.some((t) => t.id === id))?.label ?? "";
  const shownArea = openArea ?? functionOfPage(activeTab);
  const isAdmin = isAdminRole(appRole); // 1.2.4: the site administrator (the "owner" role in the database); signed out there is no firm, only this browser
  const backupFirm = dbLink?.id ?? null;
  const refreshFileBackup = useCallback(async () => { setFileBackup(isAdmin && backupFirm ? await backupStatus(backupFirm) : null); }, [isAdmin, backupFirm]);
  useEffect(() => { let live = true; (async () => { const st = isAdmin && backupFirm ? await backupStatus(backupFirm) : null; if (live) setFileBackup(st); })(); return () => { live = false; }; }, [isAdmin, backupFirm]);
  const fileBackupWarning = backupWarning(fileBackup);
  // 1.3.3, the phone rule: inside a page on a phone, a box that would change something cannot be used. A box that
  // only chooses what is shown (data-view, or a search box) works as on a computer. The style sheet draws the locked
  // ones as plain text; these stop a press, a tick or typing from reaching them (a label's press included).
  const lockedControl = (el) => {
    const c = el?.closest?.("input, select, textarea") ?? el?.closest?.("label")?.control ?? null;
    return !!c && !c.matches('[data-view], [type="search"]');
  };
  const phoneViewProps = {
    onClickCapture: (e) => { if (lockedControl(e.target)) { e.preventDefault(); e.stopPropagation(); setLockHint(Date.now()); } },
    onFocusCapture: (e) => { if (lockedControl(e.target)) e.target.blur?.(); },
    onChangeCapture: (e) => { if (lockedControl(e.target)) e.stopPropagation(); },
    onInputCapture: (e) => { if (lockedControl(e.target)) e.stopPropagation(); },
  };
  const canReport = !!(session && dbLink?.id);
  const phoneEditPage = !(activeTab === "home" || activeTab === "manual" || activeTab === "changes" || activeTab === "setup" || isFunctionHome(activeTab));
  // 1.3.3, "Report a problem" (lib/problemReports.js): anyone in the firm sends one from the footer of any page; an
  // Admin sees the list in Setup → Firm and how many are open on Home. null: not set up, or not an Admin.
  const [problemReports, setProblemReports] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [setupStart, setSetupStart] = useState("setup");
  const refreshReports = useCallback(async () => { setProblemReports(isAdmin && backupFirm ? await listReports(backupFirm) : null); }, [isAdmin, backupFirm]);
  useEffect(() => { let live = true; (async () => { const rows = isAdmin && backupFirm ? await listReports(backupFirm) : null; if (live) setProblemReports(rows); })(); return () => { live = false; }; }, [isAdmin, backupFirm]);
  const markProblem = async (id, done) => { await markReport(backupFirm, id, done); await refreshReports(); };
  const problemWarning = reportWarning(problemReports);
  // The page a report is about, in the words the person sees: the page's name, the portfolio and the asset open.
  const pageName = activeTab === "home" ? "Home" : activeTab === "setup" ? "Setup" : activeTab === "manual" ? "User manual" : activeTab === "changes" ? "Change log" : isFunctionHome(activeTab) ? `${functionOfHome(activeTab)} home` : TABS.find((t) => t.id === activeTab)?.label ?? activeTab;
  const problemContext = reportContext({ page: pageName, portfolio: scope, asset: DEAL_TABS.has(activeTab) ? inputs?.propertyName : "", version: APP_VERSION, onPhone: phoneLock, role: roleLabel(appRole) });
  // The sample firm has one made-up report, added by itself the first time an Admin opens the firm (and never again
  // once it is there, done or not), so the list and the line on Home can be seen without typing.
  const sampleReportFor = useRef("");
  const holdsSampleFund = !!funds?.[SAMPLE_FUND_NAME];
  useEffect(() => {
    if (!isAdmin || !backupFirm || !Array.isArray(problemReports) || !holdsSampleFund || sampleReportFor.current === backupFirm || hasSampleReport(problemReports)) return;
    const sample = sampleReport({ deals, fundName: SAMPLE_FUND_NAME, pageLabel: TABS.find((t) => t.id === "units")?.label, version: APP_VERSION });
    if (!sample) return;
    sampleReportFor.current = backupFirm;
    keepSampleReport(backupFirm, problemReports, sample).then((added) => { if (added) refreshReports(); }).catch(() => {});
  }, [isAdmin, backupFirm, problemReports, holdsSampleFund, deals, refreshReports]);
  // 1.2.0: the bar's buttons. On a computer a row in the dark bar; on a phone full-width rows of the ☰ menu.
  // 1.3.2: the bar's own buttons on a computer, and the same ones as lines of the menu on a phone.
  const BAR_BTN = "flex h-8 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors";
  const BAR_ON = "bg-white/15 text-white";
  const SETUP_TITLE = "Setup & Maintenance: new and edit asset or portfolio, uploads, valuations, capital activity, reports";
  const BAR_OFF = "text-slate-300 hover:bg-white/10 hover:text-white";
  const MENU_LINE = "flex h-11 w-full items-center gap-2 border-t border-gray-200 px-4 text-left text-[15px] font-semibold";
  const savedClock = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
  // 1.3.2: the bar while there is something to say about saving. On a phone it takes the room of the firm's name and
  // the subtitle, so the ☰ button never leaves the screen.
  const saveBarOn = !!(session && dbLink?.id && dbLink.role !== "viewer" && (dbLink.dirty || dbLink.conflict || dbLink.error || justSaved));
  const savedText = !session ? "Not saved. Sign in to save to the database" : lastSavedAt && !dbLink?.dirty ? `Saved ${savedClock(lastSavedAt)}` : "";
  // 1.3.2.3 (the user, 12/3: "Moved the saved button in the footer"): the saved time is in the footer of every page.
  const savedNote = <span className="whitespace-nowrap" data-testid="saved-at">{savedText}</span>;
  const utilLine = (bar, on) => (bar ? `${BAR_BTN} ${on ? BAR_ON : BAR_OFF}` : `${MENU_LINE} ${on ? "bg-primary-soft text-primary" : "bg-white text-gray-900"}`);
  // Setup & Maintenance (user, 11/30): out of the list of functions. 1.2.4: its own page (components/SetupPage.jsx).
  // 1.3.2.3 (the user, 12/3: "somewhere where it catches the users eye"): in the bar it sits right after the logo, and pointing at it (or reaching it with
  // the Tab key) opens a box that says how Setup works. The box takes the place of the browser's own tooltip there.
  const setupButton = (where) => {
    const bar = where === "bar";
    const btn = (
      <button type="button" data-testid="setup-area" aria-expanded={activeTab === "setup"} aria-pressed={activeTab === "setup"} onClick={() => { setNavOpen(false); setSetupStart("setup"); setActiveTab("setup"); }}
        {...(bar ? { "aria-describedby": "setup-help", "aria-label": "Setup & Maintenance" } : { title: SETUP_TITLE })}
        className={bar ? `flex h-9 items-center whitespace-nowrap rounded-md px-3 text-sm font-semibold ${activeTab === "setup" ? "bg-primary-soft text-primary ring-2 ring-white" : "bg-white text-ink shadow hover:bg-primary-soft"}` : utilLine(false, activeTab === "setup")}>
        {/* 1.2.1 (user, 11/30: "make the gear icon bigger as well. It should pop off the page"). */}
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="text-xl leading-none">⚙</span>{bar ? <span data-testid="setup-word">Setup</span> : <span>Setup &amp; Maintenance</span>}</span>
      </button>
    );
    if (!bar) return btn;
    return (
      <div className="group relative ml-3 max-lg:hidden" data-testid="setup-wrap">
        {btn}
        <div id="setup-help" role="tooltip" data-testid="setup-help" className="pointer-events-none invisible absolute left-0 top-full z-40 w-80 pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
          <div className="rounded-lg border border-gray-200 bg-white p-3 text-left text-xs leading-relaxed text-gray-700 shadow-lg">
            <p className="text-sm font-semibold text-gray-900">Setup &amp; Maintenance</p>
            <p className="mt-1">Where your firm&apos;s data is set up and kept up to date.</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li><b>Assets and portfolios:</b> add a new asset or portfolio, or edit one you have.</li>
              <li><b>Uploads and records:</b> each button opens the page where that upload or record is made.</li>
              <li><b>Roles:</b> what each role can see and do.</li>
              {isAdmin && <li><b>People, Workflows, Chat and Firm</b> (Admins only): who has access, approvals, who can use Ask Baywise, backups and restores.</li>}
            </ul>
            <p className="mt-1.5 text-gray-500">Click to open. What you change is saved to your firm&apos;s data and listed in the Change log.</p>
          </div>
        </div>
      </div>
    );
  };
  // The manual and the change log (and, on a phone, Setup): in the bar on a computer ("bar"), lines of the menu on a phone ("menu").
  const utilityButtons = (where) => {
    const bar = where === "bar";
    const line = (on) => utilLine(bar, on);
    return (
      <>
        {!bar && setupButton("menu")}
        {/* The manual opens inside the app (1.2.0, D17). */}
        <button type="button" onClick={() => goTab("manual")} aria-pressed={activeTab === "manual"} data-testid="manual-button" className={line(activeTab === "manual")} title="How every screen and calculation works">User manual</button>
        <button type="button" onClick={() => goTab("changes")} aria-pressed={activeTab === "changes"} className={line(activeTab === "changes")} title="What changed, when, and who changed it">Change log</button>
      </>
    );
  };

  // 1.2.1: "N more columns" on a table wider than its box. 1.2.24: started when the page is first drawn (it now waits
  // for the sign-in) and again when Reset view draws it afresh (1.2.22), so the hint follows the page that is on screen.
  const appShown = !REQUIRE_SIGN_IN || (authReady && !!session && !!dbLink?.id);
  useEffect(() => (appShown ? watchTableHints(mainRef.current) : undefined), [appShown, viewKey]);

  // 1.2.24 (user, 12/1: "Should we layer a login screen in front of it?"): nothing of the app is drawn until a person
  // has signed in and their firm's data has opened. Signed in without a firm is "no access", not the sample portfolio.
  const gate = appShown ? null : !authReady ? "loading" : !session ? "signin" : dbLink?.error ? "noaccess" : "loading";
  if (gate) return <SignInGate state={gate} session={session} error={dbLink?.error ?? ""} startMsg={signInProblem} recovery={pwRecovery} onRecoveryDone={() => setPwRecovery(false)} onSignOut={() => handleSignOut()} onSwitchAccount={() => handleSignOut(true)} />;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 1.2.0 (the design release): ONE dark bar. The areas sit in it on a
          computer and fold into the ☰ menu on a phone; the open area's tabs
          are a white row under it. Save status is in the bar, so it never
          covers a button (it used to float over the page). */}
      <header className="sticky top-0 z-30 bg-ink text-white" data-testid="top-bar">{/* above a table's fixed first column (1.1.31) */}
        <div className="flex items-center gap-x-1">
          <button type="button" onClick={goHome} aria-label="Baywise: go to Home" className={`flex h-12 min-w-0 items-center gap-2 pl-4 text-left ${saveBarOn ? "max-sm:min-w-[7rem] sm:shrink-0" : "shrink-0"}`}>{/* 1.2.16: tighter beside the logo, so the subtitle does not push the bar onto a second row */}
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white">
              <LogoMark className="h-[22px] w-[22px]" />{/* 1.2.16: logo B (user, 12/1: "go with B") */}
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold leading-tight">Baywise</h1>{/* 1.3.2 (the user, 12/3): the version number is in the footer of Home */}
              {/* 1.2.16 (user, 12/1): the subtitle under the name. */}
              <p className="truncate text-[10px] leading-tight text-white/70" data-testid="app-tagline">{TAGLINE}</p>
            </div>
          </button>
          {/* 1.3.2.3 (the user, 12/3): Setup, right after the logo, on a computer. */}
          {isWide !== false && setupButton("bar")}
          {/* Save status (user, 11/24; in the bar since 1.2.0): shows whenever there are unsaved changes. */}
          {saveBarOn && (
            <div role="status" data-testid="save-bar" className={`flex items-center gap-2 rounded-md px-2.5 py-1 text-xs sm:order-1 sm:mr-4 max-sm:mr-1 ${dbLink.conflict || dbLink.error ? "bg-neg-soft text-neg" : dbLink.dirty ? "bg-warn-soft text-warn" : "bg-white/15 text-white"}`}>
              {dbLink.dirty || dbLink.error ? (
                <>
                  <span className="font-medium">{dbLink.error ? `Couldn't save: ${dbLink.error}` : "Unsaved changes"}</span>
                  <button type="button" data-testid="save-button" onClick={() => saveToDbNow(true, true).catch(() => {})} className="rounded-md bg-primary px-3 py-1 font-semibold text-white hover:bg-blue-800">Save changes</button>
                </>
              ) : (
                <span className="font-medium">✓ Saved</span>
              )}
            </div>
          )}
          {/* 1.3.2 (the user, 12/3): your firm's name, right of the logo. 1.3.2.3 (the user, 12/3: "move the firm name to the center of the page in bold letters"):
              on a computer it is in bold in the middle of the bar. While the save bar shows on a window under 1280px there is no room in the middle, so it stays in line. */}
          {session && dbLink?.name && <span data-testid="firm-name" title={`Your firm: ${dbLink.name}`} className={`ml-2 flex min-w-0 max-w-[38vw] items-center gap-2 border-l border-white/30 pl-2.5 text-[13px] font-medium text-white/90 lg:max-w-sm lg:border-0 lg:pl-0 lg:text-lg lg:font-bold lg:text-white ${saveBarOn ? "max-sm:hidden lg:ml-3 2xl:absolute 2xl:left-1/2 2xl:top-1/2 2xl:ml-0 2xl:-translate-x-1/2 2xl:-translate-y-1/2" : "lg:absolute lg:left-1/2 lg:top-1/2 lg:ml-0 lg:-translate-x-1/2 lg:-translate-y-1/2"}`}>{/* 1.3.3 (the user, 12/3): the name in the typeface of the initials on the mark, so it stands out from the rest of the app. */}<span className="truncate" style={{ fontFamily: FIRM_FONT }} data-testid="firm-name-text">{dbLink.name}</span>{/* 1.3.2.3: the firm's mark, right of its name, on a computer */}<FirmMark name={dbLink.name} className="h-7 w-7 shrink-0 max-lg:hidden" /></span>}
          <span className="flex-1" />
          {/* 1.3.2: the menu is behind this button on a phone and a narrow window; on a computer it shows only when the person has hidden the menu. */}
          <button type="button" onClick={() => setNavOpen((o) => !o)} aria-expanded={navOpen} aria-label="Menu" className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-xl hover:bg-white/10 lg:hidden" data-testid="phone-menu">{navOpen ? "✕" : "☰"}</button>
          {menuHidden && <button type="button" onClick={() => setMenuHiddenSaved(false)} data-testid="menu-show" title="Show the menu" className={`${BAR_BTN} ${BAR_OFF} mr-1 max-lg:hidden`}><span aria-hidden="true">☰</span>&nbsp;Menu</button>}
          {/* 1.3.2 (the user, 12/3): Sign out sits in the top bar; on a phone it is the first line of the menu. 1.3.2.3: Setup is right after the logo, the firm's name is in the middle, and the saved time is in the footer of every page. */}
          {isWide !== false && (
            <div className="flex items-center gap-1 pr-3 max-lg:hidden" data-testid="bar-buttons">
              {utilityButtons("bar")}
              {session && <button type="button" data-testid="sign-out" onClick={handleSignOut} title={`Signed in as ${session.user.email}. Saves your changes, then signs out.`} className={`${BAR_BTN} border border-white/40 text-white hover:bg-white/10`}>Sign out</button>}
            </div>
          )}
        </div>
      </header>

      {/* Chat (1.2.10). 1.2.23 (user, 12/1: "I want chat first."; "every tab"): the box is the first thing under the bar, above "Working on:", on every tab. Only people on the firm's Chat list see it. */}
      {chatShown ? <ChatBox onOpen={() => setChatOpen(true)} /> : viewerOnly && chatFirm ? <ChatBox viewer /> : null}
      {/* "Working on:", the one place a portfolio is chosen, with the firm's data status beside it. */}
      <div className="border-b border-gray-200 bg-white" data-testid="picker-row">
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
          <label className="flex min-w-0 items-center gap-2 max-sm:flex-1" title="Select the portfolio you want to work on (a fund, joint venture or separate account). Every tab shows only that portfolio; All portfolios shows the whole firm.">
            {/* 1.2.39 (user, 12/3): the label shows on a phone too. 1.3.3 (the user, 12/3: "rename Portfolio Picker to 'Working on:' everywhere"). */}
            <span className="shrink-0 text-xs font-semibold text-gray-800" data-testid="picker-label">Working on:</span>
            <select data-view aria-label="Working on" data-testid="working-on" value={scope} onChange={async (e) => { const v = e.target.value; if (await confirmLeave("this portfolio")) setWorkingOn(v); }} className="h-9 min-w-0 rounded-md border border-gray-300 bg-white px-2 text-sm font-medium text-gray-900 max-sm:w-full sm:min-w-56">
              {workingOptions.map((o) => <option key={o.value || "all"} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <button type="button" onClick={resetView} data-testid="reset-view" aria-label="Reset view" title="Put this page back the way it opens: first inner tab, filters and sorting cleared, panels closed. No data changes. Asks you to save first if you have unsaved work." className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            <span aria-hidden="true">↺</span><span className="max-sm:sr-only">Reset view</span>
          </button>
          {session && !dbLink?.id && dbLink?.error ? (
            <span className="flex items-center gap-1.5 rounded-md bg-neg-soft px-2.5 py-1.5 text-xs text-neg">
              Couldn&apos;t open the firm&apos;s data: {dbLink.error}
              <button type="button" onClick={() => setCloudOpen(true)} className="rounded border border-red-300 bg-white px-1.5 py-0.5 font-medium">Database…</button>
            </span>
          ) : null}
          {/* 1.3.3.1: who else is on this asset or portfolio. Shown only while someone is. */}
          {alsoHere.length > 0 && (
            <span role="status" data-testid="presence-badge" title={alsoHere.map((o) => `${o.name}${o.page ? `: ${o.page}` : ""}`).join("\n")} className={`flex min-w-0 items-center gap-1.5 rounded-md bg-warn-soft px-2.5 text-xs font-medium text-warn ${saveAsk ? "py-1" : "py-1.5"}`}>
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-warn" />
              {/* While a save waits for an answer the badge asks the question, with its button. */}
              <span className="min-w-0 break-words" data-testid={saveAsk ? "save-ask" : undefined}>{saveAsk || badgeText(alsoHere, myPresence.key)}</span>
              {saveAsk && <button type="button" data-testid="save-anyway" onClick={() => saveToDbNow(true, true).catch(() => {})} className="shrink-0 rounded-md bg-primary px-2.5 py-1 font-semibold text-white hover:bg-blue-800">Save anyway</button>}
            </span>
          )}
          {sampleDocMsg && <span className="text-xs text-primary" role="status" data-testid="sample-docs-msg">{sampleDocMsg}</span>}
          {session && !dbLink && <span className="text-xs text-gray-500">Opening the firm&apos;s data…</span>}
          {/* Signed out, sign in from the View only line; this button is only the database panel. */}
          {session && !dbLink?.id && (
            <button type="button" onClick={() => setCloudOpen(true)} title={`Signed in as ${session.user.email}. Open the database panel.`} className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50">Database</button>
          )}
          {/* 1.3.2 (the user, 12/3): "How this works", beside the picker. */}
          <button type="button" onClick={() => setPickerHelp((o) => !o)} aria-expanded={pickerHelp} data-testid="picker-help" className="ml-auto whitespace-nowrap text-xs font-semibold text-primary underline">How this works</button>
        </div>
      </div>
      {pickerHelp && (
        <div className="border-b border-gray-200 bg-primary-soft px-4 py-2.5 text-[13px] leading-5 text-gray-900 sm:px-6" data-testid="picker-help-text" role="note">
          <div className="mx-auto flex max-w-screen-2xl items-start gap-3">
            <p className="flex-1"><b>How &quot;Working on:&quot; works.</b> Choose a portfolio (a fund, a joint venture or a separate account) and every page shows that portfolio only. <b>All portfolios</b> shows the whole firm on Home; each function&apos;s home page always shows all portfolios. A page about one portfolio or one asset asks you to choose one first, and never picks one for you.</p>
            <button type="button" onClick={() => setPickerHelp(false)} aria-label="Close" className="text-gray-600">✕</button>
          </div>
        </div>
      )}
      {/* View only: one line (it was a yellow box that pushed every page down). */}
      {/* 1.3.3, the phone rule: the line shown the first time Baywise opens on a phone, with Dismiss. */}
      {phoneLock && phoneFirst && (
        <div role="status" data-testid="phone-first" className="border-b border-blue-100 bg-primary-soft px-4 py-2 text-xs text-blue-900">
          <div className="flex items-start justify-between gap-3">
            <span>{PHONE_FIRST_LINE} <button type="button" onClick={() => setPhoneRuleOpen(true)} data-testid="phone-first-link" className="font-semibold underline">{PHONE_LINK}</button></span>
            <button type="button" onClick={dismissPhoneFirst} data-testid="phone-first-dismiss" className="shrink-0 rounded-md border border-blue-300 bg-white px-2 py-0.5 font-semibold">Dismiss</button>
          </div>
        </div>
      )}
      {/* On a phone the edit controls of a page are not shown, and one grey line says why (Home, the function home
          pages, the manual and the change log have nothing to edit). A Read Only person sees their own line instead. */}
      {phoneLock && !roleLocked && phoneEditPage && (
        <div data-testid="phone-line" className={`border-b px-4 py-1 transition-colors ${lockFlash ? "border-amber-300 bg-amber-100" : "border-gray-200 bg-gray-100"}`}>
          <p className="flex items-start gap-1 text-[11px] leading-4 tracking-tight text-gray-700"><span aria-hidden="true">🔒</span><span><b className="text-gray-900">Changes:</b> <span data-testid="phone-sentence">{PHONE_SENTENCE}.</span></span></p>
        </div>
      )}
      {phoneRuleOpen && <PhoneRuleBox onClose={() => setPhoneRuleOpen(false)} />}
      {reportOpen && <ReportProblemBox workspaceId={dbLink?.id ?? null} context={problemContext} onClose={() => setReportOpen(false)} onSent={refreshReports} />}
      {roleLocked && (
        <div role="status" data-testid="view-only" className={`border-b px-4 py-1.5 text-xs transition-colors sm:px-6 ${lockFlash ? "border-amber-300 bg-amber-100 text-amber-900" : noWorkspace && dbLink?.error ? "border-red-200 bg-neg-soft text-neg" : "border-blue-100 bg-primary-soft text-blue-900"}`}>
          <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-x-3 gap-y-1">
            <span>
              <span className="font-semibold">View only.</span>{" "}
              {viewerOnly
                ? `You have Read Only access to ${dbLink.name}. Ask an Admin for User access to make changes.`
                : noWorkspace
                  ? dbLink?.error
                    ? `Couldn't open your firm's data: ${dbLink.error}`
                    : "Opening your firm's data…"
                  : <>This is sample data (fictional)<span className="max-sm:hidden">, not a real firm&apos;s. Sign in to enter or change data; nothing is saved until you do</span>.</>}
            </span>
            {noWorkspace && dbLink?.error && <button type="button" onClick={() => setCloudOpen(true)} className="font-semibold underline">Database…</button>}
            {!session && <button type="button" onClick={() => setCloudOpen(true)} className="shrink-0 rounded-md bg-primary px-3 py-1 font-semibold text-white hover:bg-blue-800">Sign in</button>}
          </div>
        </div>
      )}

      {chatShown && (
        <ChatPanel
          key={`${dbLink.id}:${session?.user?.id ?? ""}`}
          open={chatOpen}
          workspaceId={dbLink.id}
          ctx={chatCtx}
          gate={chatState}
          onGo={(tab) => setActiveTab(tab)}
          onGate={(u) => setChatState((g) => (g ? { ...g, spent: u.spent ?? g.spent, limit: u.limit ?? g.limit } : g))}
          onClose={() => setChatOpen(false)}
        />
      )}
      {/* The toolbar row is gone (11/24): New / Edit asset and fund are in the
          Dashboard's Setup & Maintenance; save status is in the
          header; backup, restore and sample data are on the Setup page (1.2.4; under ⋯ More before). This row
          shows only notices. */}
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImportWorkspace(f);
            e.target.value = "";
          }}
        />
      {(recordNotice || importMsg) && (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-end gap-2">
        {recordNotice && (
          <span className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900" role="status" data-testid="record-notice">
            {recordNotice}
            <button type="button" onClick={() => setRecordNotice(null)} aria-label="Dismiss" className="text-amber-700">✕</button>
          </span>
        )}
        {importMsg && (
          <p className={`basis-full text-right text-xs ${importMsg.ok ? "text-emerald-700" : "text-red-600"}`}>
            {importMsg.text}
            <button type="button" onClick={() => setImportMsg(null)} className="ml-2 text-gray-500 hover:text-gray-700" aria-label="Dismiss">✕</button>
          </p>
        )}
        </div>
      )}
        {cloudOpen && (
          <CloudPanel
            startMsg={signInProblem}
            session={session}
            link={dbLink?.id ? dbLink : null}
            recovery={pwRecovery}
            onRecoveryDone={() => setPwRecovery(false)}
            onClose={() => { setCloudOpen(false); setSignInProblem(""); }}
            onSaveNow={() => saveToDbNow(true, true)}
            onSignOut={() => handleSignOut()}
            onSwitchAccount={() => handleSignOut(true)}
          />
        )}
      {/* Asset inputs slide-over (phase O): opens only from New asset / Edit asset. */}
      {panelOpen && (
        <div className="fixed inset-0 z-40 flex" role="dialog" aria-modal="true" aria-label="Asset inputs" onKeyDown={(e) => e.key === "Escape" && setPanelOpen(false)}>
          <div className="absolute inset-0 bg-gray-900/20" onClick={() => setPanelOpen(false)} />
          <aside className="relative z-10 flex h-full w-[26rem] min-w-0 max-w-full flex-col overflow-x-hidden bg-white shadow-2xl" data-testid="asset-panel">{/* 1.1.31: never wider than the screen (on a phone the Done button was cut off) */}
            <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
              <div className="min-w-0">
                <div className="text-xs text-gray-500">Asset inputs</div>
                <div className="truncate text-sm font-semibold text-gray-900">{inputs.propertyName || "Unnamed deal"}</div>
              </div>
              <button type="button" autoFocus onClick={() => setPanelOpen(false)} className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700">Done</button>
            </div>
            <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-5">
              <DealInputsPanel
                linked={!!activeDeal.linked}
                key={activeDealId}
                inputs={inputs}
                onChange={setInputs}
                fundNames={[...new Set([...Object.keys(funds), ...fundDeals.map((d) => d.inputs.fundName?.trim()).filter(Boolean)])]}
                fundTerms={funds[resolveFund(inputs.fundName)] ?? null}
                docCtx={session && dbLink?.id ? { workspaceId: dbLink.id, dealId: activeDealId, email: session.user?.email ?? null, canEdit: !locked } : null}
                onLoanSetup={activeDeal.linked ? null : () => { setPanelOpen(false); setActiveTab("debt"); setTimeout(() => document.querySelector('[data-testid="loan-setup"]')?.scrollIntoView({ block: "start" }), 250); }}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Body */}
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-6 flex gap-6 items-start">

        <SideMenu
          activeTab={activeTab} shownArea={shownArea} onToggleArea={setOpenArea} onOpenTab={goTab} onHome={goHome}
          onOpenFunction={(label) => { if (activeTab === functionHomeId(label)) { setNavOpen(false); setOpenArea(label); } else goTab(functionHomeId(label)); }}
          tabCounts={tabCounts} unitCount={inputs.units.length} fundAssetCount={fundDeals.length} hideTab={(tab) => tab.id === "firmecon" && !firmBoth}
          open={navOpen} onClose={() => setNavOpen(false)} hidden={menuHidden} onHide={() => setMenuHiddenSaved(true)}
          top={isWide === false ? <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-2" data-testid="menu-top"><span />{session && <button type="button" data-testid="sign-out-menu" onClick={handleSignOut} className="rounded-md border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-800">Sign out</button>}</div> : null}
        >
          {isWide === false && <div className="mt-auto flex flex-col" data-testid="menu-utilities">{utilityButtons("menu")}{phoneLock && <button type="button" onClick={() => { setNavOpen(false); setPhoneRuleOpen(true); }} data-testid="phone-menu-link" className={utilLine(false, false)}>{PHONE_LINK}</button>}</div>}
        </SideMenu>

        {/* Right: results */}
        <main key={viewKey} ref={mainRef} className="flex-1 min-w-0 space-y-5">

          {/* Panel. 1.3.3: on a phone it is read, not edited (the phone rule; app/globals.css .phone-view). */}
          <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm p-6 max-sm:p-3 ${phoneLock ? "phone-view" : ""}`} data-testid="page-panel" {...(phoneLock ? phoneViewProps : {})}>
            {/* 1.3.2 (the user, 12/3): every page of a function has a button back to the function's home page. A blue
                pill, so it is not taken for Home, which goes to the site's landing page. */}
            {functionOfTab(activeTab) && (
              <button type="button" onClick={() => goTab(functionHomeId(functionOfTab(activeTab)))} data-testid="function-back" title={`Back to ${functionOfTab(activeTab)}'s home page`} className="mb-3 inline-flex min-h-8 items-center gap-1 rounded-full border border-primary bg-primary-soft px-3 text-xs font-semibold text-primary hover:bg-blue-100">
                <span aria-hidden="true">‹</span>{functionOfTab(activeTab)} home
              </button>
            )}
            {activeTab === "manual" && <Manual />}
            {activeTab === "setup" && (
              <SetupPage key={setupStart} startTab={setupStart} phone={phoneLock ? <PhoneOnly title="Setup &amp; Maintenance" onList={() => setPhoneRuleOpen(true)} /> : null} reports={isAdmin && dbLink?.id ? <ProblemReportsCard rows={problemReports} onMark={markProblem} onRefresh={refreshReports} /> : null} actions={setupActions} isAdmin={isAdmin} fileBackup={isAdmin ? <FileBackupCard workspaceId={backupFirm} firmName={dbLink?.name ?? ""} status={fileBackup} onRefresh={refreshFileBackup} /> : null} role={appRole} workspaceId={dbLink?.id ?? null} myEmail={session?.user?.email ?? ""} onMembers={setFirmMembers} workflows={<SetupWorkflows workflows={workflows} onChange={changeWorkflows} members={firmMembers} email={session?.user?.email ?? ""} todayISO={todayLocalISO()} />} signedIn={!!session} hasFirm={!!(session && dbLink?.id)} onDatabase={() => setCloudOpen(true)} chat={<ChatSetup workspaceId={dbLink?.id} email={session?.user?.email ?? ""} onChanged={refreshChat} />} onBackup={handleExportWorkspace} onRestore={() => importRef.current?.click()}>
                  {can(appRole, "diagnostics") && (
                    <div className="relative ml-auto" data-testid="sample-data-menu">{/* ml-auto: at the right of its row even when the row wraps, so the menu (which opens leftward) stays on the screen */}
                      <button
                        type="button"
                        aria-expanded={sampleOpen}
                        aria-haspopup="menu"
                        onClick={() => setSampleOpen((o) => !o)}
                        title="Load or remove the fictional sample portfolios and test deals (Developers only when signed in)"
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        Sample data (test) ▾
                      </button>
                      {sampleOpen && (
                        <div role="menu" className="absolute right-0 z-30 mt-1 max-h-[calc(100vh-12rem)] w-96 max-w-[calc(100vw-4rem)] overflow-y-auto rounded-lg border border-amber-200 bg-white p-2 shadow-lg">
                          <p className="mb-2 rounded bg-amber-50 px-2 py-1.5 text-xs leading-snug text-amber-900">
                            For demos and testing. These change the firm&apos;s data for everyone and are logged in the change log. The sample assets and addresses are fictional.
                          </p>
                          {[
                            { label: "Load Model Fund I", sub: "The complete test fund: rebuild the nine fictional sample assets (edits to them are lost) with sample business plans, actuals, prospects, valuations and market data, construction data and documents (tenant-named leases replace unnamed ones); the sample pipeline deals, pre-screened; portfolio manager Taylor Brooks; sample tenant credit and aged rent", run: handleLoadSamplePortfolio, ask: "Load Model Fund I? This rebuilds the nine fictional sample assets in the firm's data for everyone, with sample business plans, actuals, prospects, valuations, construction data and documents; any edits to them are lost. Lease records on the sample assets with no tenant name are replaced by the tenant-named sample leases. The sample pipeline deals are added and screened." },
                            { label: "Add drawn photos to the sample assets", sub: "Drawn photos and floor plans for sample assets with none (edits kept)", run: handleAddSampleMedia, ask: "Add drawn (fictional) photos and floor plans to the sample assets that have none? Nothing else on them changes." },
                            { label: "Add risk test data to the sample assets", sub: "Made-up lenders, cap providers and environmental entries (where empty)", run: handleAddRiskTestData, ask: "Add made-up lenders, rate cap providers and environmental entries to the sample assets where they're empty? Nothing else changes." },
                            { label: "Add sample documents", sub: "Fictional Model Fund I documents (LPA, PPM, asset, sale and lease documents) with their abstracts, into the Document Library (skips any already there)", run: handleAddSampleDocs, ask: "Upload the fictional Model Fund I sample documents to the firm's document store, with their abstracts? Documents already there are skipped. Disposition documents go on a sale (a new fictional sample sale where an asset has none)." },
                            { label: "Add sample business plans", sub: "A fictional business plan and monthly actuals for each Model Fund I asset; Route 9 runs At Risk and Harbor Light Off Plan (replaces earlier sample plans; plans you made are kept)", run: handleAddSamplePlans, ask: "Add fictional business plans and monthly actuals to the Model Fund I sample assets? Earlier sample plans are replaced; plans you made yourself are kept, and nothing else changes." },
                            { label: "Add sample prospects", sub: "A fictional leasing pipeline for each Model Fund I asset (prospects on the vacant units and a renewal), leasing managers, and rent comps where an asset has none (replaces earlier sample prospects; yours are kept)", run: handleAddSampleLeasing, ask: "Add a fictional leasing pipeline to the Model Fund I sample assets, with rent comps where an asset has none? Earlier sample prospects are replaced; prospects and comps you entered are kept." },
                            { label: "Add sample valuations and market data", sub: "A fictional submarket for each Model Fund I asset (Market Data, with the asset tagged) and quarterly valuations after each asset's first six months (Valuation); replaces earlier sample entries, keeps yours", run: handleAddSampleMarket, ask: "Add fictional market data (a submarket per Model Fund I asset) and sample valuations? Earlier sample entries are replaced; your own submarkets, valuations and asset tags are kept." },
                            { label: "Add sample GP partners", sub: "Two fictional outside GP partners of Model Fund I and their agreements (one fund-wide, one for Granite Ave only), read by Claude and waiting to be checked in Finance → GP Partners", run: handleAddSampleGpPartners, ask: "Add two fictional outside GP partners and upload their agreements to Model Fund I's documents? Nothing changes in the fund until you check and save each agreement's terms in Finance → GP Partners." },
                            { label: "Add sample tenant credit and aged rent", sub: "Fictional credit records, a credit-change flag and prospect screenings for the Model Fund I tenants, and a sample aged receivables report (replaces earlier sample entries; yours are kept)", run: handleAddSampleCredit, ask: "Add fictional tenant credit records, a credit-change flag, prospect screenings and a sample aged receivables report to Model Fund I? Earlier sample entries are replaced; records, flags and uploads you made are kept." },
                            { label: "Add sample comps", sub: "Fictional sales comps (Comps) and rent comps (Active Leasing) for sample assets with none (edits kept)", run: handleAddSampleComps, ask: "Add fictional sales and rent comps to the sample assets that have none? Assets with comps of their own are not changed." },
                            { label: "Add sample pipeline deals", sub: "Three fictional deals (under contract, LOI, screening) in Acquisitions → Pipeline", run: handleAddSamplePipeline, ask: "Add three fictional pipeline deals to the Pipeline? Deals already there are not changed." },
                            { label: "Add construction test data", sub: "Fictional TI and capital jobs with invoices for the sample assets (replaces earlier sample jobs)", run: handleAddConstructionTestData, ask: "Add the fictional construction jobs and invoices (mock TI actuals) to the sample assets? Earlier sample jobs are replaced; nothing else changes." },
                            { label: "Load test scenario", sub: "Add three fictional test deals to Model Fund I", run: handleLoadTest, ask: "Load the test scenario? This adds three fictional test deals to the firm's data for everyone." },
                            { label: "Clear test data", sub: "Remove all sample and test deals", run: handleClearTest, ask: "Clear test data? This removes every sample and test deal from the firm's data for everyone. Your own deals are not touched." },
                          ].map((a) => (
                            <button
                              key={a.label}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setSampleOpen(false);
                                if (window.confirm(a.ask)) a.run();
                              }}
                              className="block w-full rounded px-2 py-1.5 text-left hover:bg-gray-50"
                            >
                              <span className={`block text-xs font-medium ${a.label.startsWith("Clear") ? "text-red-600" : "text-gray-800"}`}>{a.label}</span>
                              <span className="block text-xs text-gray-500">{a.sub}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
              </SetupPage>
            )}
            {needsChoice ? (
              // 1.2.0 (the user's decision of 11/28): a screen that shows one portfolio never picks one quietly.
              <div className="mx-auto max-w-md py-6 text-center" data-testid="choose-portfolio">
                <p className="text-xs text-gray-500">{areaOf(activeTab)}</p>
                <h2 className="text-[22px] leading-7 font-semibold text-gray-900">{TABS.find((t) => t.id === activeTab)?.label}</h2>
                <div className="mt-4 rounded-lg border-2 border-dashed border-gray-300 p-5">
                  <h3 className="text-base font-semibold text-gray-900">Choose a portfolio</h3>
                  <p className="mt-1 text-sm text-gray-600">This screen shows one portfolio at a time. Firm-wide totals are on Home.</p>
                  <div className="mt-3 space-y-2">
                    {workingOptions.filter((o) => o.value).map((o) => (
                      <button key={o.value} type="button" onClick={() => setWorkingOn(o.value)} data-testid="choose-portfolio-option" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50">
                        {o.value}
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{o.type}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : needsAsset ? (
              <div className="mx-auto max-w-md py-6 text-center" data-testid="choose-asset">
                <p className="text-xs text-gray-500">{areaOf(activeTab)}</p>
                <h2 className="text-[22px] leading-7 font-semibold text-gray-900">{TABS.find((t) => t.id === activeTab)?.label}</h2>
                <div className="mt-4 rounded-lg border-2 border-dashed border-gray-300 p-5">
                  <h3 className="text-base font-semibold text-gray-900">Choose an asset</h3>
                  <p className="mt-1 text-sm text-gray-600">This screen shows one asset at a time.{scope ? ` ${scopeLabel(scope, funds)} has ${viewDeals.length} ${viewDeals.length === 1 ? "asset" : "assets"}.` : ""}</p>
                  <div className="mt-3 space-y-2">
                    {viewDeals.map((d) => (
                      <button key={d.id} type="button" onClick={() => setActiveDealId(d.id)} data-testid="choose-asset-option" data-current={d.id === activeDealId ? "true" : undefined} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50">
                        {d.inputs.propertyName || "Untitled"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (<>
            {/* 1.3.1.2: an Admin is told on Home when the nightly copy of uploaded files is late or failed, or the download is over a month old. */}
            {activeTab === "home" && isAdmin && fileBackupWarning && (
              <p className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert" data-testid="backup-warning">
                <span>{fileBackupWarning}</span>
                <button type="button" onClick={() => goTab("setup")} className="font-semibold underline">Open Setup</button>
              </p>
            )}
            {/* 1.3.3: an Admin is told on Home how many reported problems are open. */}
            {activeTab === "home" && isAdmin && problemWarning && (
              <p className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert" data-testid="reports-warning">
                <span>{problemWarning}</span>
                <button type="button" onClick={() => { setSetupStart("firm"); goTab("setup"); }} className="font-semibold underline">Open the list</button>
              </p>
            )}
            {isFunctionHome(activeTab) && functionOfHome(activeTab) && (
              <FunctionHome
                refresh={sampleDocMsg ? 1 : 0} workflows={workflows}
                label={functionOfHome(activeTab)}
                deals={firmFundDeals} funds={funds} valuations={valuations} pipeline={pipeline?.deals ?? []}
                done={comps?.actionsDone ?? {}} workflowItems={workflowItems} workspaceId={session && dbLink?.id ? dbLink.id : null}
                hideTab={(tab) => tab.id === "firmecon" && !firmBoth}
                onOpenTab={(tab) => goTab(tab)}
                onOpenDeal={(id, tab) => openDealPage(id, tab, goTab)}
              />
            )}
            {activeTab === "home" && (
              <HomeView
                refresh={sampleDocMsg ? 1 : 0} workflows={workflows}
                workflowItems={workflowItems}
                pipeline={pipeline?.deals ?? []}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                done={comps?.actionsDone ?? {}}
                onMarkDone={roleLocked ? null : (item, undo) => phoneAct(() => setComps((c) => ({ ...c, actionsDone: markDone(c?.actionsDone, item, { by: session?.user?.email ?? "", undo }) })))}
                deals={fundDeals}
                funds={viewFunds}
                valuations={valuations}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                figures={firmItems.map((f) => ({ ...f, title: `${FIGURE_DEFS[f.key]} · Click to open ${TABS.find((t) => t.id === FIGURE_TABS[f.key])?.label ?? "it"}.`, onOpen: () => goTab(FIGURE_TABS[f.key]) }))}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
                tabLabels={{ ...Object.fromEntries(TAB_GROUPS.flatMap((g) => g.tabs.map((t) => [t.id, t.label]))), changes: "Change log" }}
                onOpenTab={(tab) => { setCalStartAll(tab === "calendar"); setActiveTab(tab); }}
                onOpenDeal={(id, tab) => openDealPage(id, tab, setActiveTab)}
              />
            )}
            {["forsale", "offers", "trackrecord", "dispdocs"].includes(activeTab) && (
              <Dispositions
                workflowFor={workflowFor}
                key={`disp-${saleOpen ?? ""}`}
                onMemo={(dealId, saleId) => openMemo({ side: "disp", dealId, saleId })}
                initialOpen={saleOpen}
                gate={chatState}
                onOffers={() => goTab("offers")}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                userId={session?.user?.id ?? null}
                funds={funds}
                fundDeals={firmFundDeals}
                view={activeTab}
                deals={viewDeals}
                valuations={valuations}
                canEdit={!locked}
                onUpdate={updateDealInputs}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
              />
            )}
            {activeTab === "quick" && (
              <PipelineDealPicker
                groups={screenerOptions(pipeline.deals ?? [], deals, { scope, isPipelineDeal: (d) => isPipeline(d, todayLocalISO()) && viewDeals.some((v) => v.id === d.id) })}
                value={screenRow ? `row:${screenRow.id}` : isPipeline(activeDeal, todayLocalISO()) ? `deal:${activeDeal.id}` : ""}
                onPick={handlePickScreener}
                onEdit={!phoneLock && (!screenRow || (screenSt?.model && screenSt.kind !== "passed" && screenSt.kind !== "closed")) ? () => setPanelOpen(true) : null}
                label={`${(pipeline.deals ?? []).filter((r) => PIPELINE_ACTIVE.includes(r.stage)).length} active on the Pipeline`}
              />
            )}
            {/* 1.2.22 (user, 12/1: "move the live rates to the top", above the asset picker): the first thing on the Debt tab. */}
            {activeTab === "debt" && liveRatesPanel}
            {DEAL_TABS.has(activeTab) && activeTab !== "quick" && (
              <AssetPicker
                deals={viewDeals}
                snapshots={savedDeals.filter((s) => !deals.some((d) => d.id === s.id))}
                activeId={activeDealId}
                onPick={(id) => { setActiveDealId(id); setLeasingAll(false); setAllHere(false); }}
                allOption={activeTab === "leasing" ? { label: `All assets${scope ? ` in ${scopeLabel(scope, funds)}` : ""}`, active: leasingAll, onPick: () => setLeasingAll(true) }
                  : ALL_TABS.has(activeTab) ? { label: `All assets${scope ? ` in ${scopeLabel(scope, funds)}` : ""}`, active: allHere, onPick: () => setAllHere(true) } : null}
                onOpenSnapshot={handleOpenSnapshot}
                onEdit={phoneLock ? null : () => setPanelOpen(true)}
                label={assetCountText(fundDeals, { scope, underwritings: viewDeals.filter((d) => !d.inputs.fundName?.trim()).length })}
              />
            )}
            {DEAL_TABS.has(activeTab) && activeTab !== "quick" && !(activeTab === "leasing" && leasingAll) && !(ALL_TABS.has(activeTab) && allHere) && activeDeal && (
              <SoldLockBar
                inputs={activeDeal.inputs}
                isAdmin={isAdmin}
                canEdit={!locked}
                blocked={soldBlocked}
                onUnlock={(reason) => { noteAudit(`Unlocked ${activeDeal.inputs.propertyName || "a sold asset"} for a correction: ${reason}`); updateDealInputs(activeDeal.id, (inp) => unlockAsset(inp, { by: session?.user?.email ?? auditUser ?? "", reason })); }}
                onRelock={() => { noteAudit(`Locked ${activeDeal.inputs.propertyName || "a sold asset"} again`); updateDealInputs(activeDeal.id, (inp) => relockAsset(inp, { by: session?.user?.email ?? auditUser ?? "" })); }}
              />
            )}
            {activeTab === "delinquency" && (
              <RentDelinquency
                funds={viewFunds}
                dealsOf={delinquencyDealsOf}
                canEdit={!locked}
                email={session?.user?.email ?? ""}
                onChange={setDelinquency}
                onOpenTab={async (tab, dealId) => { if (dealId && deals.some((d) => d.id === dealId)) setActiveDealId(dealId); goTab(tab); }}
                scopeLabel={scope ? scopeLabel(scope, funds) : ""}
              />
            )}
            {["taxes", "insurance", "condition", "contracts"].includes(activeTab) && (
              <PropertyMgmt
                all={allHere}
                onAll={setAllHere}
                key={activeTab}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                tab={activeTab}
                deal={activeDeal}
                deals={viewDeals.filter((d) => d.inputs.fundName?.trim())}
                canEdit={!locked}
                onUpdate={updateDealInputs}
                onOpenTab={goTab}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
              />
            )}
            {activeTab === "market" && (
              <MarketData workspaceId={session && dbLink?.id ? dbLink.id : null} isOwner={dbLink?.role === "owner"} comps={comps} onChange={setComps} deals={fundDeals} canEdit={!locked} onUpdateDeal={updateDealInputs} email={session?.user?.email ?? ""} />
            )}
            {activeTab === "funddebt" && (
              <FundDebt onOpenLoan={async (id) => { if (!deals.some((d) => d.id === id) || !(await confirmLeave())) return; setActiveDealId(id); setActiveTab("debt"); }} deals={viewDeals.filter((d) => d.inputs.fundName?.trim()).map((d) => ({ ...d, inputs: { ...d.inputs, fundName: resolveFund(d.inputs.fundName) } }))} funds={viewFunds} marks={valuations} />
            )}
            {activeTab === "credit" && (
              <TenantCreditTab
                all={allHere}
                onAll={setAllHere}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                deal={activeDeal?.inputs?.fundName?.trim() ? activeDeal : null}
                deals={viewDeals.filter((d) => d.inputs.fundName?.trim())}
                funds={funds}
                canEdit={!lockedHere}
                onUpdate={updateDealInputs}
                onOpenLeases={(id) => { setActiveDealId(id); setActiveTab("leases"); }}
              />
            )}
            {activeTab === "leasing" && (
              <Leasing
                market={comps?.market ?? null}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                deal={activeDeal}
                deals={viewDeals.filter((d) => d.inputs.fundName?.trim())}
                canEdit={!lockedHere}
                onUpdate={updateDealInputs}
                onOpenDeal={(id) => setActiveDealId(id)}
                all={leasingAll}
                onAll={setLeasingAll}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
              />
            )}
            {activeTab === "units" && (
              <UnitRoll
                serviceLine={serviceRentLineFor(comps?.market ?? null, { submarketId: inputs.submarketId, zip: inputs.zip }, inputs.rentPerSF)}
                units={inputs.units}
                inputs={inputs}
                email={session?.user?.email ?? ""}
                onChange={(units) => setInputs((prev) => ({ ...prev, units }))}
                onInputs={(fn) => setInputs(fn)}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                dealId={activeDeal.id}
                viewer={viewerOnly}
                delinquencyByUnit={(() => {
                  const dq = funds[resolveFund(inputs.fundName)]?.delinquency;
                  const ms = Object.keys(dq?.months ?? {}).sort();
                  if (!ms.length) return null;
                  const a = aggregateDelinquency(dq.months[ms.at(-1)], dq.mapping, [{ id: activeDeal.id, inputs }]);
                  return { month: ms.at(-1), byUnit: Object.fromEntries(a.tenants.filter((t) => t.unitId).map((t) => [t.unitId, t])) };
                })()}
              />
            )}
            {activeTab === "units" && inputs.fundName?.trim() && (
              <div className="mt-4">
                <Delinquency
                  fundName={resolveFund(inputs.fundName)}
                  deals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === resolveFund(inputs.fundName)).map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs }))}
                  dealId={activeDeal.id}
                  email={session?.user?.email ?? ""}
                  onOpen={() => goTab("delinquency")}
                  delinq={funds[resolveFund(inputs.fundName)]?.delinquency ?? {}}
                  canEdit={!lockedHere}
                  onChange={(updater, note) => setDelinquency(resolveFund(inputs.fundName), updater, note)}
                />
              </div>
            )}
            {activeTab === "quick" && (() => {
              // Underwriter: pipeline deals only (phase M, 11/23); the
              // Pipeline Deal dropdown and what each row shows (1.1.6).
              const today = todayLocalISO();
              const row = screenRow;
              const st = screenSt;
              const card = row && (
                <ScreenerRowCard
                  row={row}
                  state={st}
                  justScreened={justScreened === row.id}
                  canEdit={!locked}
                  onImpact={st?.model ? () => { preloadImpact(st.model.id, fundOfDeal(pipeline.deals ?? [], st.model.id)); setActiveTab("impact"); } : null}
                  onComps={st?.model ? () => { setActiveDealId(st.model.id); setActiveTab("research"); } : null}
                  onOpenAsset={st?.asset ? () => { setActiveDealId(st.asset.id); setActiveTab("plan"); } : null}
                  onOpenPipeline={() => setActiveTab("pipeline")}
                />
              );
              // Closed, or picked with no screening: the row's card only.
              // 1.3.2 (the consistency walk): the page's name as its heading when the model, which draws its own
              // (components/QuickUnderwrite.jsx), is not on the page: a closed deal, a deal with no model yet, an owned asset.
              const heading = (
                <div data-testid="quick-heading">
                  <h2 className="text-[22px] leading-7 font-semibold text-gray-900">Underwriter</h2>
                  <HowThisWorks tab="quick" />
                </div>
              );
              if (row && (st.kind === "closed" || !st.model)) return <div className="space-y-4">{heading}{card}</div>;
              const owned = !row && !isPipeline(activeDeal, today);
              const passed = st?.kind === "passed";
              return (
                <div className="space-y-4">
                  {owned && heading}
                  {card}
                  {row && st?.model && !owned && (
                    <UnderwritingBar
                      row={row}
                      cards={underwritingCards(row, deals, uwFigures)}
                      activeDealId={activeDeal.id}
                      funds={Object.keys(funds).sort().map((n) => ({ name: n, label: fundOptionLabel(n, funds) }))}
                      canEdit={!locked && !passed}
                      onModelIn={(fund) => handleModelIn(row, fund)}
                      startedFrom={startedFrom}
                    />
                  )}
                  <ScreenerPicker activeDeal={activeDeal} owned={owned} pipelineRow={row ?? null} activeRows={(pipeline.deals ?? []).filter((r) => PIPELINE_ACTIVE.includes(r.stage))} onPickRow={(id) => handlePickScreener(`row:${id}`)} onSyncRow={locked || passed || !row ? null : (patch) => { if (!requireEdit()) return; noteAudit(`Updated pipeline row ${row.name} from Underwriter`); setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? { ...x, ...patch } : x)) })); }} />
                  {!owned && (
                    // Passed / lost: decided, so read-only (user, 11/25).
                    <fieldset disabled={passed} className={`min-w-0 space-y-4 ${passed ? "opacity-60" : ""}`} data-testid={passed ? "screener-readonly" : undefined}>
                      <ScreenerFundImpact activeDeal={activeDeal} deals={deals} portfolioDeals={firmFundDeals} funds={row ? funds : viewFunds /* 1.1.35: a pipeline deal can be modelled in any portfolio, whatever the header selects */} todayISO={today} curve={effectiveCurve(baseCurve, anchorToLive, live)} defaultFund={row ? fundOfDeal(pipeline.deals ?? [], activeDeal.id) : ""} requireFund={!!row} onOpenImpact={(f) => { preloadImpact(activeDeal.id, f); setActiveTab("impact"); }} />
                      <QuickUnderwrite
                        inputs={activeDeal.quick ?? quickBase(activeDeal)}
                        noiGrowthStart={noiGrowthStart(comps?.market ?? null, activeDeal.inputs?.submarketId ?? null)}
                        exitCapStart={exitCapStart(comps?.market ?? null, activeDeal.inputs?.submarketId ?? null)}
                        onChange={passed ? () => {} : setQuick}
                        linked={!!activeDeal.linked}
                        onLinkChange={passed ? () => {} : setLinked}
                        onCurveImport={handleCurveImport}
                        asset={activeDeal.inputs}
                        pipelineRow={row ?? null}
                        onRowChange={locked || passed || !row ? null : (patch) => { if (!requireEdit()) return; setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? { ...x, ...patch } : x)) })); }}
                        canEdit={!locked && !passed}
                        mid={<>
                          {/* 1.2.36: the loan's term sheet and the market sit under the answer, so the answer is on the first screen. */}
                  {/* 1.2.21: the loan from the lender's term sheet, read here and filed in Documents. */}
                  {row && st?.model && !owned && !passed && (
                    <LoanSetup
                      phone={phoneLock ? <PhoneOnly title="New Loan Setup" onList={() => setPhoneRuleOpen(true)} className="mt-3" /> : null}
                      key={`uw-${activeDeal.id}`}
                      variant="underwriter"
                      inputs={activeDeal.inputs}
                      quick={activeDeal.quick ?? quickBase(activeDeal)}
                      onQuickChange={setQuick}
                      workspaceId={session && dbLink?.id ? dbLink.id : null}
                      dealId={activeDeal.id}
                      email={session?.user?.email ?? null}
                      gate={chatState}
                      canEdit={!locked}
                    />
                  )}
                  {/* 1.2.20: the deal's submarket and zip code, and the data service's market view. */}
                  {row && st?.model && !owned && (
                    <UnderwriterMarket
                      market={comps?.market ?? { submarkets: [], stats: [] }}
                      setMarket={(fn) => { if (!requireEdit()) return; setComps((c) => ({ ...c, market: fn(c?.market ?? { submarkets: [], stats: [] }) })); }}
                      deal={activeDeal}
                      onInputs={(fn) => updateDealInputs(activeDeal.id, fn)}
                      row={row}
                      onRowChange={locked || passed ? null : (patch) => setPipeline((p) => ({ ...p, deals: p.deals.map((x) => (x.id === row.id ? { ...x, ...patch } : x)) }))}
                      canEdit={!locked && !passed}
                      workspaceId={session && dbLink?.id ? dbLink.id : null}
                    />
                  )}
                        </>}
                      />
                    </fieldset>
                  )}
                </div>
              );
            })()}
            {activeTab === "cashflow" && <CashFlowAnalysis inputs={inputs} results={results} />}
            {activeTab === "debt" && (
              <DebtSizingPanel
                /* 1.2.22: Loan setup sits right under the tab's heading (the asset's name), ahead of the figures worked out from the loan. */
                top={(
              <LoanSetup
                phone={phoneLock ? <PhoneOnly title="New Loan Setup" onList={() => setPhoneRuleOpen(true)} className="mt-3" /> : null}
                key={activeDealId}
                inputs={inputs}
                results={results}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                dealId={activeDealId}
                email={session?.user?.email ?? null}
                gate={chatState}
                canEdit={!lockedHere}
                onChange={setInputs}
                onApplyDeal={applyToDeal}
                fundNames={Object.keys(funds)}
                fundTerms={funds[resolveFund(inputs.fundName)] ?? null}
                todayISO={todayLocalISO()}
                onOpenDocuments={() => setActiveTab("documents")}
              />
                )}
                debt={debt}
                cashFlows={annualCashFlows}
                inputs={inputs}
                cap={capSettingsFor(activeDeal.quick, inputs, debt.loanAmount)}
                onCapChange={setCap}
              />
            )}
            {activeTab === "debt" && (
              <LoanAgreementPanel
                deal={activeDeal}
                results={results}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                canEdit={!!(session && dbLink?.id && dbLink.role !== "viewer") && !phoneLock}
                email={session?.user?.email ?? null}
                fundName={resolveFund(inputs.fundName)}
                onOpenDocuments={() => setActiveTab("documents")}
              />
            )}
            {/* 1.2.5 (user, 11/30): recourse, guarantees, guarantor covenants and crossed loans. */}
            {activeTab === "debt" && (
              <LoanRecourse deal={activeDeal} deals={deals} loanAmount={results?.debt?.loanAmount ?? null} canEdit={!lockedHere} onChange={setInputs} onOpenDocuments={() => setActiveTab("documents")} />
            )}
{activeTab === "returns" && (
              <ReturnsAnalysis returns={returns} cashFlows={annualCashFlows} waterfall={waterfall} inputs={inputs} savedDeals={fundDeals.filter((d) => d.id !== activeDealId)} dscr={debt.dscr} />
            )}
            {activeTab === "sensitivity" && (
              <SensitivityTables
                inputs={inputs}
                baseIRR={returns.irr}
                baseEM={returns.equityMultiple}
              />
            )}
            {activeTab === "stress" && (
              <StressTest
                market={comps?.market ?? null}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                inputs={inputs}
                results={results}
                savedDeals={fundDeals}
                fundTerms={funds[resolveFund(inputs.fundName)] ?? null}
                activeId={activeDealId}
              />
            )}
            {convertAsk && (() => {
              const pl = (pipeline?.deals ?? []).find((r) => r.id === convertAsk);
              return pl ? <ConvertDialog row={pl} options={convertOptions(pl, deals, uwFigures)} close={pl.expectedClose || todayLocalISO()} onCancel={() => setConvertAsk(null)} onConvert={(id) => convertPipelineFrom(pl, id)} /> : null;
            })()}
            {/* 1.2.6: the IC memos of a purchase or a sale, opened from the deal */}
            {activeTab === "icmemo" && (
              <IcMemoPage approvalsFor={(subject) => <WorkflowRecord workflows={workflows} subject={subject} />} target={memoFor} pipeline={pipeline?.deals ?? []} deals={deals} funds={funds} firmComps={comps?.comps ?? []} fundDeals={firmFundDeals}
                curve={effectiveCurve(baseCurve, anchorToLive, live)} todayISO={todayLocalISO()} canEdit={!locked} email={session?.user?.email ?? ""}
                workspaceId={session && dbLink?.id ? dbLink.id : null} signedIn={!!session}
                onRow={(rowId, fn) => { if (!requireEdit()) return; setPipeline((p) => ({ ...p, deals: (p?.deals ?? []).map((r) => (r.id === rowId ? fn(r) : r)) })); }}
                onSale={(dealId, saleId, fn) => updateDealInputs(dealId, (inp) => ({ ...inp, dispositions: (inp.dispositions ?? []).map((s) => (s.id === saleId ? fn(s) : s)) }))}
                onDealInputs={updateDealInputs}
                onBack={() => setActiveTab(memoFor?.from && memoFor.from !== "icmemo" ? memoFor.from : memoFor?.side === "disp" ? "forsale" : "pipeline")} />
            )}
            {(activeTab === "calendar" || activeTab === "dispcalendar") && (
              <ClosingCalendar key={activeTab} pageTab={activeTab} workflows={workflows} startOn={calStartAll ? "all" : activeTab === "dispcalendar" ? "sale" : "purchase"} pipeline={pipeline?.deals ?? []} deals={fundDeals} done={comps?.actionsDone ?? {}}
                onMarkDone={roleLocked ? null : (item, undo) => phoneAct(() => setComps((c) => ({ ...c, actionsDone: markDone(c?.actionsDone, item, { by: session?.user?.email ?? "", undo }) })))}
                onAddEvent={locked ? null : (row, ev) => setCalendarEvents(row, (list) => [...list, makeEvent(ev)], `Added calendar event "${ev.name}" (${ev.date}) to ${row.name}`)}
                onRemoveEvent={locked ? null : (row, id) => setCalendarEvents(row, (list) => list.filter((e) => e.id !== id), `Removed a calendar event from ${row.name}`)}
                onOpenTab={goTab} onOpenDeal={(id, tab) => openDealPage(id, tab, goTab)} />
            )}
            {activeTab === "pipeline" && (
              <Pipeline
                workflowFor={workflowFor}
                key={`pipeline-${scope}`}
                workingOn={scope}
                pipeline={pipeline}
                onChange={setPipeline}
                fundNames={Object.keys(funds)}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                onScreen={handleScreenPipeline}
                onConvert={handleConvertPipeline}
                onSendToFundImpact={handleSendToFundImpact}
                onMemo={(d) => openMemo({ side: "acq", rowId: d.id })}
                deals={deals}
                portfolioDeals={firmFundDeals}
                funds={viewFunds}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
              />
            )}
            {activeTab === "impact" && (
              <FundImpact
                key={`${impactPreselect.join(",")}|${impactFund}`}
                deals={deals}
                portfolioDeals={firmFundDeals}
                rows={pipeline?.deals ?? []}
                funds={viewFunds}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                preselect={impactPreselect}
                initialFund={impactFund}
                onFundTermsChange={handleFundTermsChange}
                onAddToFund={handleAddToFund}
              />
            )}
            {activeTab === "reports" && (
              <Reports
                key={reportTarget?.nonce ?? "reports"}
                initial={reportTarget}
                pipelineRows={pipeline?.deals ?? []}
                pipeline={unassignedDeals}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                onApplyDeal={applyToDeal}
                deals={fundDeals}
                funds={viewFunds}
                marks={valuations}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                onFundTermsChange={handleFundTermsChange}
                comps={comps}
              />
            )}
            {activeTab === "distributions" && (
              <DistributionAnalysis
                deals={fundDeals}
                funds={viewFunds}
                marks={valuations}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                onFundTermsChange={handleFundTermsChange}
              />
            )}
            {activeTab === "fundsummary" && (
              <FundSummary
                deals={fundDeals /* 1.3.3.5.1: every asset of the portfolio, as Portfolio Return and Asset Summary count them (it was the assets open on screen: 9 of 12 on the sample firm) */}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                funds={viewFunds}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                onFundTermsChange={handleFundTermsChange}
                onOpenTab={setActiveTab}
                planSlot={(fund) => (
                  <FundPlan
                    fixedFund={fund}
                    deals={fundDeals}
                    funds={viewFunds}
                    marks={valuations}
                    curve={effectiveCurve(baseCurve, anchorToLive, live)}
                    canEdit={!locked}
                    email={session?.user?.email ?? null}
                    onFundTermsChange={handleFundTermsChange}
                  />
                )}
              />
            )}
            {activeTab === "benchmark" && (
              <Benchmarking deals={fundDeals} funds={viewFunds} marks={valuations} curve={effectiveCurve(baseCurve, anchorToLive, live)} comps={comps} onChange={setComps} canEdit={!locked} email={session?.user?.email ?? null} />
            )}
            {activeTab === "gpecon" && (
              <GpEconomics role="gp" deals={fundDeals} funds={viewFunds} curve={effectiveCurve(baseCurve, anchorToLive, live)} scopeName={scope ? scopeLabel(scope, funds) : ""} />
            )}
            {activeTab === "gppartners" && (
              <GpPartners deals={fundDeals} funds={viewFunds} curve={effectiveCurve(baseCurve, anchorToLive, live)} gp={gpPartners} canEdit={!locked} workspaceId={dbLink?.id ?? null} email={session?.user?.email ?? null} scopeName={scope ? scopeLabel(scope, funds) : ""}
                onAddPartner={handleAddGpPartner} onSaveAgreement={handleSaveGpAgreement} onRemoveAgreement={handleRemoveGpAgreement} />
            )}
            {activeTab === "treasury" && <Treasury />}
            {activeTab === "firmecon" && (
              <FirmEconomics deals={fundDeals} funds={viewFunds} curve={effectiveCurve(baseCurve, anchorToLive, live)} scopeName={scope ? scopeLabel(scope, funds) : ""} />
            )}
            {activeTab === "sponsorecon" && (
              <GpEconomics key="sponsor" role="sponsor" deals={fundDeals} funds={viewFunds} curve={effectiveCurve(baseCurve, anchorToLive, live)} scopeName={scope ? scopeLabel(scope, funds) : ""} />
            )}
            {activeTab === "fund" && (
              <SubTabs label="Portfolio Return" testId="pr-subtabs" tabs={[["nav", "NAV"], ["returns", "Returns"], ["capital", "Capital"], ["cash", "Cash flows"]]}>
              {/* 1.2.1 (mockup E): four sub-tabs in place of the "On this page" index. */}
              {/* 1.3.2: the page's note. It has no data-sub, so it shows on every sub-tab (the page's own heading is not drawn on NAV). */}
              {/* 1.3.2 (the consistency walk): the page's name as its heading on NAV too. The other sub-tabs draw the heading of the returns section (components/FundAnalysis.jsx). */}
              <h2 data-sub="nav" data-testid="fund-heading" className="text-[22px] leading-7 font-semibold text-gray-900">Portfolio Return</h2>
              <HowThisWorks tab="fund" className="mb-3 max-w-4xl" />
              <div data-sub="nav">
              <FundNav
                deals={fundDeals}
                funds={viewFunds}
                marks={valuations}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                onOpenValuation={() => setActiveTab("valuations")}
              />
              </div>
              <div data-sub="returns">
              {Object.entries(viewFunds).filter(([, f]) => Object.keys(f?.delinquency?.months ?? {}).length).map(([name, f]) => (
                <div key={name} className="mb-4">
                  <DelinquencySummary
                    delinq={f.delinquency}
                    deals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === name).map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs }))}
                    title={`${name} rent delinquency`}
                    onOpen={() => setActiveTab("delinquency")}
                  />
                </div>
              ))}
              <div className="mb-4">
                <BudgetVsActualSummary deals={fundDeals.map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs }))} onOpen={() => setActiveTab("plan")} />
              </div>
              </div>
              <FundAnalysis
                savedDeals={fundDeals}
                unassigned={ownedUnassigned.map((d) => ({ id: d.id, name: d.inputs.propertyName || "Unnamed deal" }))}
                onAssignFund={handleAssignFund}
                allAssets={[
                  ...deals.map((d) => ({ id: d.id, inputs: d.inputs })),
                  ...savedDeals.filter((s) => !deals.some((d) => d.id === s.id)),
                ]}
                currentDeal={{ inputs, irrFlows: irrFlows ?? [], metrics: { irr: returns.irr, equityMultiple: returns.equityMultiple, yearOneCashOnCash: returns.yearOneCashOnCash, equityRequired: debt.equityRequired, loanAmount: debt.loanAmount } }}
                onSave={handleSaveDeal}
                onRemove={handleRemoveDeal}
                funds={viewFunds}
                onFundTermsChange={handleFundTermsChange}
                onNewFund={() => setFundEditor({ mode: "new" })}
                newFundReason={canNewPortfolio ? null : adminOnlyReason("set up a portfolio")}
                onEditFund={(name) => setFundEditor({ mode: "edit", name })}
                onDeleteFund={handleDeleteFund}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
              />
              {/* 1.2.22: underwritten against actual (or the note that no baseline is frozen) comes after the returns, not before them. */}
              <div data-sub="returns" className="mt-5">
              {[...new Set(fundDeals.map((d) => resolveFund(d.inputs.fundName)).filter(Boolean))].map((name) => (
                <FundUwTable
                  key={`uw-${name}`}
                  fundName={name}
                  deals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === name).map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs }))}
                  onOpen={() => setActiveTab("assets")}
                />
              ))}
              </div>
              </SubTabs>
            )}
            {activeTab === "assets" && (
              <AssetSummary
                market={comps?.market ?? null}
                deals={fundDeals}
                funds={viewFunds}
                marks={valuations}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                onOpenDeal={(id) => {
                  if (!deals.some((d) => d.id === id)) return;
                  setActiveDealId(id);
                  setActiveTab("plan"); // owned assets open on their business plan (Underwriter is for the pipeline)
                }}
                onOpenLeases={(id) => {
                  if (!deals.some((d) => d.id === id)) return;
                  setActiveDealId(id);
                  setActiveTab("leases");
                }}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                canEdit={!locked}
                email={session?.user?.email ?? null}
                onApplyDeal={applyToDeal}
              />
            )}
            {activeTab === "dispcand" && (
              <DispositionCandidates
                deals={fundDeals}
                funds={viewFunds}
                valuations={valuations}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
                onOpenSellHold={(id) => { setActiveDealId(id); setActiveTab("sellhold"); }}
                onOpenSale={(id) => { setActiveDealId(id); setActiveTab("forsale"); }}
              />
            )}
            {activeTab === "sellhold" && (
              <SellHold
                all={allHere}
                onAll={setAllHere}
                deal={fundDeals.find((d) => d.id === activeDealId) ?? null}
                fundDeals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === resolveFund(inputs.fundName))}
                fundName={resolveFund(inputs.fundName)}
                terms={inputs.fundName?.trim() ? { ...DEFAULT_FUND_TERMS, ...(funds[resolveFund(inputs.fundName)] ?? {}), name: resolveFund(inputs.fundName) } : null}
                canEdit={!lockedHere}
                onTermsChange={(patch) => handleFundTermsChange(resolveFund(inputs.fundName), patch)}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                onStartSale={handleStartSale}
                saleInProgress={(inputs.dispositions ?? []).some((s) => ACTIVE_SALE_STAGES.includes(s.stage))}
              />
            )}
            {activeTab === "valuations" && (
              <Valuations
                deals={fundDeals}
                funds={viewFunds}
                market={comps?.market ?? null}
                marks={valuations}
                onMarksChange={setValuationsByPerson}
                onDealInputs={locked ? null : updateDealInputs}
                email={session?.user?.email ?? ""}
                onOpenFundReturn={() => setActiveTab("fund")}
                curve={effectiveCurve(baseCurve, anchorToLive, live)}
                onOpenDoc={session && dbLink?.id ? async (docId, page) => {
                  const d = (await listDealDocs(dbLink.id)).find((x) => x.id === docId);
                  if (d?.files?.[0]) window.open(`${await dealFileLink(d.files[0].path)}${page ? `#page=${page}` : ""}`, "_blank", "noopener");
                } : null}
              />
            )}
            {activeTab === "changes" && (
              <p className="mb-2 text-xs text-gray-500" data-testid="release-line">Baywise version <b>{APP_VERSION}</b> · released {RELEASE_DATE} · <a href="https://github.com/williamggalipeau-cloud/underwriting-calculator/releases" target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">release notes</a></p>
            )}
            {activeTab === "changes" && (
              <ChangeLog
                log={auditLog}
                user={auditUser}
                onUserChange={changeAuditUser}
                signedInEmail={session?.user?.email ?? null}
                dbLog={dbLink?.id && session ? dbLog : null}
                dbName={dbLink?.name}
                canRevert={locked ? null : (e) => revertCheck(e, revertRoot({ deals, funds, valuations, pipeline }))}
                onRevert={locked ? null : handleRevert}
                restoreRecords={[
                  ...deals.map((d) => ({ path: ["deals", d.id], label: `Asset: ${d.inputs.propertyName || "Unnamed deal"}` })),
                  ...Object.keys(funds).sort().map((n) => ({ path: ["funds", n], label: `Fund: ${n}` })),
                  ...(pipeline?.deals ?? []).map((d) => ({ path: ["pipeline", d.id], label: `Pipeline: ${d.name || "Pipeline deal"}` })),
                ]}
                restorePreview={restorePreview}
                onRestore={locked ? null : handleRestore}
                deleted={recentlyDeleted(deletedRows, { deals, savedDeals, funds })}
                onUndelete={locked ? null : handleUndelete}
              />
            )}
            {activeTab === "leases" && (
              <Leases
                all={allHere}
                onAll={setAllHere}
                workspace={session && dbLink?.id ? dbLink : null}
                signedIn={!!session}
                email={session?.user?.email ?? null}
                userId={session?.user?.id ?? null}
                canEdit={!!(session && dbLink?.id && dbLink.role !== "viewer") && !phoneLock}
                deal={activeDeal}
                fundDeals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === resolveFund(inputs.fundName))}
                fundName={resolveFund(inputs.fundName)}
                dealInputs={(id) => (deals.find((d) => d.id === id) ?? savedDeals.find((d) => d.id === id))?.inputs ?? null}
                onApplyUnits={handleApplyLease}
                onUpdateInputs={updateDealInputs}
                extraDates={entityDates(funds[resolveFund(inputs.fundName)]?.entities ?? [], resolveFund(inputs.fundName))}
              />
            )}
            {activeTab === "plan" && (
              <SubTabs key={`plan-tabs-${activeDealId}`} label="Asset Business Plan" testId="plan-subtabs" tabs={[["plan", "Plan"], ["leasing", "Leasing"], ["capital", "Capital"], ["media", "Photos and map"]]}>
              {/* 1.2.1 (mockup E): the plan in four sub-tabs. */}
              <div className="mb-4" data-sub="plan">
                <MarketCheck title="Market check · plan assumptions" valueLabel="Plan" testId="plan-market-check" check={marketCheck(inputs, comps?.market ?? null, { mode: "plan", flags: flagsOf(funds[resolveFund(inputs.fundName)]) })} />
              </div>
              <BusinessPlan
                key={activeDealId}
                dealId={activeDealId}
                inputs={inputs}
                fundName={resolveFund(inputs.fundName)}
                fundType={inputs.fundName?.trim() ? fundType(funds[resolveFund(inputs.fundName)]?.type) : ""}
                fundDeals={fundDeals.filter((d) => resolveFund(d.inputs.fundName) === resolveFund(inputs.fundName)).map((d) => ({ id: d.id, inputs: (deals.find((x) => x.id === d.id) ?? d).inputs }))}
                canEdit={!lockedHere}
                email={session?.user?.email ?? null}
                onApplyDeal={applyToDeal}
              />
              <div data-sub="media">
                <AssetMedia
                  key={`media-${activeDealId}`}
                  dealId={activeDealId}
                  inputs={inputs}
                  canEdit={!lockedHere}
                  workspaceId={session && dbLink?.id ? dbLink.id : null}
                  onApplyDeal={applyToDeal}
                />
              </div>
              </SubTabs>
            )}
            {/* Documents panels in workflow tabs (user, 11/24): the library's documents of each tab's types. */}
            {session && dbLink?.id && ["funddebt", "valuations", "leases", "insurance", "fundsummary", "assets"].includes(activeTab) && (
              <div className="mt-4">
                <WorkflowDocs
                  key={activeTab + (DEAL_TABS.has(activeTab) ? activeDealId : "")}
                  label={{ funddebt: "Debt documents", valuations: "Appraisals", leases: "Estoppels, CAM and billing", insurance: "Insurance certificates", fundsummary: "Governing documents", assets: "Asset documents" }[activeTab]}
                  workspaceId={dbLink.id}
                  canEdit={dbLink.role !== "viewer" && !phoneLock}
                  email={session?.user?.email ?? null}
                  types={{ funddebt: ["loan", "rate_cap", "loan_term_sheet"], valuations: ["appraisal"], leases: ["estoppel", "cam", "billing"], insurance: ["insurance_cert"], fundsummary: ["lpa", "ppm", "jva", "sma"], assets: null }[activeTab]}
                  uploadTypes={{ funddebt: ["loan", "rate_cap"], valuations: ["appraisal"], leases: ["estoppel", "cam", "billing"], insurance: ["insurance_cert"], fundsummary: ["lpa", "ppm", "jva", "sma"], assets: [] }[activeTab]}
                  deals={DEAL_TABS.has(activeTab) ? [activeDeal] : activeTab === "funddebt" ? viewDeals.filter((d) => d.inputs.fundName?.trim()) : activeTab === "fundsummary" ? [] : fundDeals}
                  portfolios={activeTab === "fundsummary" ? Object.keys(viewFunds) : []}
                  funds={funds}
                  onOpenLibrary={() => goTab("documents")}
                />
              </div>
            )}
            {activeTab === "documents" && (
              <Documents
                workspace={session && dbLink?.id ? dbLink : null}
                signedIn={!!session}
                email={session?.user?.email ?? null}
                userId={session?.user?.id ?? null}
                canEdit={!!(session && dbLink?.id && dbLink.role !== "viewer") && !phoneLock}
                deal={activeDeal}
                allDeals={libraryDeals}
                resolve={resolveFund}
                scopePortfolio={scope || ""}
                funds={funds}
                dealInputs={(id) => (deals.find((d) => d.id === id) ?? savedDeals.find((d) => d.id === id))?.inputs ?? null}
                onApplyDeal={applyToDeal}
                onApplyFund={applyToFund}
                onNewDeal={handleNewDealFrom}
                onAddPipeline={handleAddPipelineFromOM}
                marks={valuations}
                onApplyMark={applyToMark}
                onOpenTab={async (tab, dealId) => {
                  if (!(await confirmLeave())) return;
                  if (dealId && deals.some((d) => d.id === dealId)) setActiveDealId(dealId);
                  setActiveTab(tab);
                }}
              />
            )}
            {activeTab === "acqdocs" && (
              <AcquisitionDocs
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                deals={viewDeals}
                pipeline={pipeline?.deals ?? []}
                canEdit={!locked}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
                onOpenLibrary={() => setActiveTab("documents")}
              />
            )}
            {activeTab === "acqmemos" && (
              <IcMemosTab side="acq" scopeName={scope ? scopeLabel(scope, funds) : ""} onOpen={openMemo}
                rows={memoFiles(pipeline?.deals ?? [], [], { side: "acq" })}
                choices={(pipeline?.deals ?? []).filter((r) => r.stage !== "passed").map((r) => ({ key: r.id, label: r.name || "Pipeline deal", count: (r.icMemos ?? []).length, target: { side: "acq", rowId: r.id } }))} />
            )}
            {activeTab === "dispmemos" && (
              <IcMemosTab side="disp" scopeName={scope ? scopeLabel(scope, funds) : ""} onOpen={openMemo}
                rows={memoFiles([], viewDeals, { side: "disp" })}
                choices={viewDeals.flatMap((d) => (d.inputs?.dispositions ?? []).map((s) => ({ key: `${d.id}/${s.id}`, label: `${d.inputs.propertyName || "Asset"}${s.scope === "partial" ? " (part)" : ""}`, count: (s.icMemos ?? []).length, target: { side: "disp", dealId: d.id, saleId: s.id } })))} />
            )}
            {["documents", "acqdocs", "dispdocs"].includes(activeTab) && (
              <MemoFiles
                rows={memoFiles(pipeline?.deals ?? [], viewDeals, { side: activeTab === "acqdocs" ? "acq" : activeTab === "dispdocs" ? "disp" : "" })}
                where={activeTab === "acqdocs" ? "purchases" : activeTab === "dispdocs" ? "sales" : "purchases and sales"}
                onOpen={openMemo}
              />
            )}
            {activeTab === "documents" && <ReportFiles rows={reportFiles(viewFunds)} onOpen={openReport} />}
            {activeTab === "research" && (
              <Research
                all={allHere}
                onAll={setAllHere}
                deal={activeDeal}
                deals={viewDeals}
                firmComps={comps}
                market={comps?.market ?? null}
                canEdit={!lockedHere}
                onUpdate={updateDealInputs}
                workspaceId={session && dbLink?.id ? dbLink.id : null}
                email={session?.user?.email ?? null}
                scopeName={scope ? scopeLabel(scope, funds) : ""}
                subject={{
                  name: inputs.propertyName,
                  price: inputs.purchasePrice,
                  sf: inputs.squareFootage,
                  noi1: annualCashFlows[0]?.noi ?? 0,
                  exitNOI: returns.exitNOI ?? annualCashFlows[(inputs.holdPeriodYears ?? annualCashFlows.length) - 1]?.noi ?? 0, exitNoiYear: returns.exitNoiYear ?? null,
                  exitValue: returns.exitValue,
                  exitCap: returns.exitCapRate,
                  holdYears: inputs.holdPeriodYears,
                  acquisitionDate: inputs.acquisitionDate || activeDeal.quick?.acquisitionDate,
                }}
                onSetExitCap={handleSetExitCap}
              />
            )}
            </>)}
            {leaveAsk && (
              // 1.2.0 (the design release, G): the app's own box, in the shared button style, main action first.
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="leave-title" data-testid="leave-dialog">
                <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
                  <h2 id="leave-title" className="text-base font-semibold text-gray-900">Save your changes?</h2>
                  <p className="mt-1 text-sm text-gray-600">You have unsaved changes. Save them before you leave {leaveAsk.where}?</p>
                  <div className="mt-4 flex flex-col gap-2">
                    <button type="button" autoFocus onClick={() => leaveAsk.resolve("save")} className="min-h-10 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800">Save and leave</button>
                    <button type="button" onClick={() => leaveAsk.resolve("discard")} className="min-h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50">Leave without saving</button>
                    <button type="button" onClick={() => leaveAsk.resolve("stay")} className="min-h-10 rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft">Stay on this screen</button>
                  </div>
                  <p className="mt-3 text-xs text-gray-500">Leaving without saving drops only what hasn&apos;t been saved yet and reloads the saved data.</p>
                </div>
              </div>
            )}
            {fundEditor && (
              <FundTermsEditor
                key={fundEditor.mode + (fundEditor.name ?? "")}
                mode={fundEditor.mode}
                initial={fundEditor.mode === "edit" ? { ...DEFAULT_FUND_TERMS, ...(funds[fundEditor.name] ?? {}), name: fundEditor.name } : undefined}
                existingNames={[...new Set([...Object.keys(funds), ...fundDeals.map((d) => d.inputs.fundName?.trim()).filter(Boolean)])]}
                currentDealName={inputs.propertyName}
                onSave={handleFundSave}
                onClose={() => setFundEditor(null)}
                workspaceId={session && dbLink?.id && dbLink.role !== "viewer" && !phoneLock ? dbLink.id : null}
                email={session?.user?.email ?? null}
                portfolioAssets={fundEditor.mode === "edit" ? libraryDeals.filter((d) => resolveFund(d.inputs?.fundName) === fundEditor.name).map((d) => ({ id: d.id, name: d.inputs?.propertyName || d.id })) : []}
                gpPartners={gpPartners}
              />
            )}
          </div>
          {/* 1.3.2 (the user, 12/3): the version number, in the footer on Home (it was in the top bar). 1.3.2.3: the footer is on every page and holds the saved time. */}
          {(activeTab === "home" || savedText || canReport) && (
            <footer className="mt-6 border-t border-gray-200 pt-3 text-center text-xs text-gray-500" data-testid="page-footer">
              {activeTab === "home" && <span data-testid="home-footer">Baywise <span data-testid="app-version" title={`Version ${APP_VERSION}, released ${RELEASE_DATE}`}>{versionLabel()}</span> · released {usDate(RELEASE_DATE)}</span>}
              {activeTab === "home" && savedText ? " · " : ""}{savedNote}
              {/* 1.3.3 (the user, 12/3): "Report a problem", on every page, on a computer and on a phone. */}
              {canReport && <>{activeTab === "home" || savedText ? " · " : ""}<button type="button" onClick={() => setReportOpen(true)} data-testid="report-problem" className="min-h-6 font-semibold text-primary underline">{REPORT_LABEL}</button></>}
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}
