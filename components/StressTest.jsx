"use client";

import Fold from "@/components/Fold";
import HowThisWorks from "@/components/HowThisWorks";
import { moneyShort } from "@/lib/format";
import { useEffect, useMemo, useState } from "react";
import { applyStress, rateRiseNote } from "@/lib/stress";
import { underwrite } from "@/lib/calculations";
import { xirr } from "@/lib/fundTimeline";
import { allHistoryOdds, factorHistories, heldUp, moveText, replay, replayYears, yearsWithHistory, HISTORY_MIN_YEARS } from "@/lib/backtest";
import { todayLocalISO } from "@/lib/today";
import { defaultRiskFree, defaultTarget, riskAdjusted } from "@/lib/riskAdjusted";
import { PORTFOLIO_ID, ZERO_FACTORS, addFactors, baseDeals, changeTone, signedChange, distribution, factorsText, isZero, portfolioFactorsFor, portfolioReplay, portfolioSimulator, portfolioYears, savedPortfolioIrr, stressedDeal, stressedEvents, summarise } from "@/lib/stressPortfolio";
import { DEFAULT_CORR, FACTORS, FACTOR_LABELS, bandOfProb, combinedSigma, factorOdds, jointOdds, oddsText, oneInText, sigmas, simulate, volatility } from "@/lib/stressSigma";

// ── Formatting helpers ────────────────────────────────────────────────────────
function fmt(n, d = 0) {
  if (!isFinite(n) || n == null) return "—";
  return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
function fmtPct(n, d = 1) { return isFinite(n) && n != null ? `${fmt(n, d)}%` : "—"; }
function fmtX(n, d = 2) { return isFinite(n) && n != null ? `${fmt(n, d)}x` : "—"; }
const fmtM = (v) => moneyShort(v);

// Apply stress factors to a copy of inputs

// ── Factor slider input ───────────────────────────────────────────────────────
// 1.2.12 (user, 12/1): the word for a band of odds, shown beside the number.
const BAND_CLS = { plausible: "bg-emerald-50 text-emerald-700", unlikely: "bg-amber-50 text-amber-800", highly: "bg-red-50 text-red-700" };
function OddsTag({ band }) {
  if (!band) return null;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BAND_CLS[band.id]}`} data-testid="odds-word">{band.label}</span>;
}
const sdText = (s) => `${s.toFixed(1)} standard deviation${Math.abs(s - 1) < 0.05 ? "" : "s"}`;

function FactorRow({ label, sublabel, value, onChange, min, max, step = 1, suffix, sigma = null, odds = null, hist = null, hideOdds = false }) {
  return (
    <div>
    <div className="flex items-center gap-4 max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1">
      <div className="w-48 shrink-0 max-sm:w-full">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sublabel && <p className="text-xs text-gray-500">{sublabel}</p>}
      </div>
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 min-w-0 h-2 rounded-full accent-blue-600 cursor-pointer"
        />
        <div className="flex items-center gap-1 w-28">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= min && v <= max) onChange(v);
            }}
            className="w-16 text-right text-sm font-mono border border-gray-200 rounded-lg px-2 py-1 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
          <span className="text-xs text-gray-500 w-8">{suffix}</span>
        </div>
      </div>
      <div className="w-20 text-right">
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
          value === 0 ? "bg-gray-100 text-gray-500" :
          value > 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
        }`}>
          {value === 0 ? "Base" : value > 0 ? `+${value}${suffix}` : `${value}${suffix}`}
        </span>
        {sigma != null && value !== 0 && <span className="mt-0.5 block text-xs font-semibold text-gray-500" data-testid="factor-sigma">= {sigma.toFixed(1)}σ</span>}
      </div>
    </div>
    {/* 1.2.12: the odds of a move this large or larger in one year (the direction that hurts), and the word for it. */}
    {!hideOdds && <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-gray-500 sm:pl-52" data-testid="factor-odds">
      {!odds ? "Not moved" : odds.favourable ? "A move that helps: no odds shown" : <><span>{sdText(odds.sigma)}</span><span aria-hidden="true">·</span><span className="font-semibold text-gray-900">{oddsText(odds.prob)}</span><OddsTag band={odds.band} /></>}
    </p>}
    {/* 1.2.18: the same move counted in history, beside the bell curve's odds. */}
    {hist && !hist.thin && (
      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500 sm:pl-52" data-testid="factor-history">
        <span>History</span><span className="font-semibold text-gray-900">{hist.count ? oddsText(hist.prob) : "never this large"}</span><span>{hist.count} of {hist.n} yearly changes since {hist.since}</span>
      </p>
    )}
    </div>
  );
}

// ── Delta badge ───────────────────────────────────────────────────────────────
function Delta({ base, stressed, format = "pct", higherIsBetter = true }) {
  const delta = isFinite(stressed) && isFinite(base) ? stressed - base : NaN;
  // 1.3.3.5.2 (open list E53): the change at the precision shown; one that rounds to zero has no sign and no colour.
  const dp = format === "pct" ? 1 : 2;
  const tone = format === "$" ? (delta === 0 ? "same" : (delta > 0) === higherIsBetter ? "better" : "worse") : changeTone(base, stressed, higherIsBetter, dp);
  const display = format === "pct"
    ? `${signedChange(delta, 1)}%`
    : format === "x"
    ? `${signedChange(delta, 2)}x`
    : `${delta > 0 ? "+" : ""}${fmtM(delta)}`;

  if (!isFinite(delta)) return <span className="text-gray-300">—</span>;
  return (
    <span className={`text-xs font-medium ${tone === "same" ? "text-gray-500" : tone === "better" ? "text-emerald-600" : "text-red-600"}`}>
      {display}
    </span>
  );
}

// ── Metric cell ───────────────────────────────────────────────────────────────
function MetricPair({ base, stressed, format = "pct", higherIsBetter = true }) {
  const formatVal = (v) => {
    if (!isFinite(v)) return "—";
    if (format === "pct") return `${v.toFixed(1)}%`;
    if (format === "x") return `${v.toFixed(2)}x`;
    if (format === "$") return fmtM(v);
    return v;
  };
  // 1.3.3.5.2 (open list E53): the stressed figure is coloured by which way it moved from the base (red worse,
  // green better, plain when it did not move), as the change under it is. It used to be red below a fixed level,
  // so a cash yield that rose under the stress still printed in red.
  const tone = changeTone(base, stressed, higherIsBetter, format === "pct" ? 1 : format === "x" ? 2 : 0);
  return (
    <td className="px-3 py-2.5 text-right tabular-nums">
      <div className="flex flex-col items-end gap-0.5">
        <span className="text-xs text-gray-500">{formatVal(base)}</span>
        <span className={`text-sm font-semibold ${!isFinite(stressed) ? "text-gray-500" : tone === "better" ? "text-emerald-700" : tone === "worse" ? "text-red-600" : "text-gray-900"}`} data-tone={tone}>
          {formatVal(stressed)}
        </span>
        <Delta base={base} stressed={stressed} format={format} higherIsBetter={higherIsBetter} />
      </div>
    </td>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_FACTORS = {
  vacancyDelta: 0, rentEscDelta: 0, rateDelta: 0,
  exitCapDelta: 0, opexDelta: 0, constructionDelta: 0,
};

export default function StressTest({ inputs, results, savedDeals, fundTerms = null, activeId = null, onStressedDealsChange, market = null, curve = undefined }) {
  // 1.3.3.3 (the user, 12/3: "the IRR doesn't change regardless of what risk factor adjustment I make"): the asset chosen
  // at the top of the app is listed ONCE. Until now it was listed first as "active" and again among the portfolio's
  // assets, and factors kept under "active" never reached the Portfolio IRR. When it is one of the portfolio's assets
  // the page opens on that asset by its own id; "active" is left only for an asset that is not in the portfolio.
  const activeInFund = !!activeId && savedDeals.some((d) => d.id === activeId);
  // 1.3.3.4 (the user, 12/3: "all scenarios should be able to run on an asset and portfolio basis"; 12/4, "Yes to all
  // six questions" on docs/mockups/stress_1334_*.png): "Whole portfolio" is the first line of the picker and the page
  // opens on it. Its stress (`pf`: factors moved by hand, or a year replayed with each asset's own market) is carried
  // by every asset of the portfolio, and an asset's own stress adds to it.
  const hasPortfolio = savedDeals.length > 0;
  // One portfolio at a time (choice 6). With "All portfolios" chosen at the top the page is given every portfolio's
  // assets, so the first line of the picker says so rather than calling them one portfolio.
  const manyFunds = new Set(savedDeals.map((d) => (d.inputs?.fundName ?? "").trim()).filter(Boolean)).size > 1;
  const [pickedId, setSelectedId] = useState(null);
  const pickedOk = pickedId === PORTFOLIO_ID ? hasPortfolio : pickedId === "active" ? !activeInFund : savedDeals.some((d) => d.id === pickedId);
  const selectedId = pickedId && pickedOk ? pickedId : hasPortfolio ? PORTFOLIO_ID : "active";
  const isPortfolio = selectedId === PORTFOLIO_ID;
  const [factorsById, setFactorsById] = useState({});
  const [pf, setPf] = useState({ factors: ZERO_FACTORS, year: null });
  const pfOn = !!pf.year || !isZero(pf.factors);
  const pfFor = (id) => (id === "active" ? ZERO_FACTORS : portfolioFactorsFor(pf, id));
  const pfCarried = isPortfolio ? ZERO_FACTORS : pfFor(selectedId); // what this asset carries from the whole portfolio

  const ownFactors = factorsById[selectedId] ?? DEFAULT_FACTORS; // what the sliders of an asset hold
  const shownFactors = isPortfolio ? pf.factors : ownFactors; // what the sliders show
  const currentFactors = isPortfolio ? pf.factors : addFactors(pfCarried, ownFactors); // the stress in total
  const ownStressIds = savedDeals.filter((d) => !isZero(factorsById[d.id])).map((d) => d.id);
  const [volEdits, setVolEdits] = useState({});
  const [sim, setSim] = useState(null);
  const [simBusy, setSimBusy] = useState(false);
  // On the whole portfolio a factor moved by hand ends a replay: the sliders start from the replay's average.
  const setFactor = (key) => (val) => (isPortfolio
    ? setPf((prev) => ({ factors: { ...prev.factors, [key]: val }, year: null }))
    : setFactorsById((prev) => ({
      ...prev,
      [selectedId]: { ...(prev[selectedId] ?? DEFAULT_FACTORS), [key]: val },
    })));
  const resetCurrentFactors = () => (isPortfolio ? setPf({ factors: ZERO_FACTORS, year: null }) : setFactorsById((prev) => ({ ...prev, [selectedId]: DEFAULT_FACTORS })));

  // Base case: nothing is moved. On the whole portfolio that is no portfolio stress and no asset with its own.
  const isBaseCase = isPortfolio ? !pfOn && ownStressIds.length === 0 : isZero(currentFactors);
  const slidersAtZero = isPortfolio ? !pfOn : isZero(ownFactors);

  // ── Selected asset base inputs & results ─────────────────────────────────
  const selectedInputs = useMemo(() => {
    if (selectedId === "active") return inputs;
    return savedDeals.find((d) => d.id === selectedId)?.inputs ?? inputs;
  }, [selectedId, savedDeals, inputs]);
  const volInfo = useMemo(() => volatility(market, selectedInputs?.submarketId), [market, selectedInputs]);
  const vol = { ...volInfo.vol, ...volEdits };
  const sig = sigmas(currentFactors, vol);
  const combined = combinedSigma(currentFactors, vol, DEFAULT_CORR);
  // 1.2.12 (user, 12/1): odds for each factor, for the moves together, and for the return.
  const volKey = FACTORS.map((k) => vol[k]).join("|");
  const factorKey = FACTORS.map((k) => currentFactors[k] ?? 0).join("|");
  const odds = useMemo(() => factorOdds(currentFactors, vol), [factorKey, volKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const joint = useMemo(() => jointOdds(currentFactors, vol, DEFAULT_CORR), [factorKey, volKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const simKey = `${selectedId}|${factorKey}|${volKey}`;
  const simNow = sim?.key === simKey ? sim : null; // a simulation counts only for the stress it was run for

  // 1.2.18: each factor's history of yearly moves, the same move counted in it, and the replay of a real year.
  const histories = useMemo(() => factorHistories(market, selectedInputs?.submarketId), [market, selectedInputs]);
  const hOdds = useMemo(() => allHistoryOdds(histories, currentFactors), [histories, factorKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const held = useMemo(() => heldUp(histories), [histories]);
  const years = useMemo(() => replayYears(todayLocalISO()), []);
  const otherYears = useMemo(() => (isPortfolio ? portfolioYears(savedDeals, market) : yearsWithHistory(histories)).filter((y) => !years.includes(y)), [histories, years, isPortfolio, savedDeals, market]);
  const [replayYearById, setReplayYearById] = useState({});
  const replayed = useMemo(() => {
    const y = replayYearById[selectedId];
    if (!y) return null;
    const r = replay(histories, y);
    return FACTORS.every((k) => (ownFactors[k] ?? 0) === r.factors[k]) ? r : null; // a factor moved by hand ends the replay
  }, [replayYearById, selectedId, histories, factorKey, ownFactors]); // eslint-disable-line react-hooks/exhaustive-deps
  const replayYear = isPortfolio ? pf.year : replayed?.year ?? null;
  const runReplay = (y) => {
    if (isPortfolio) { const r = portfolioReplay(savedDeals, market, y); setPf({ factors: r.mean, year: y, byId: r.byId, rows: r.rows, missing: r.missing }); return; }
    const r = replay(histories, y);
    setFactorsById((prev) => ({ ...prev, [selectedId]: { ...DEFAULT_FACTORS, ...r.factors } }));
    setReplayYearById((prev) => ({ ...prev, [selectedId]: y }));
  };

  const selectedBaseResults = useMemo(() => {
    if (selectedId === "active") return results;
    return underwrite(selectedInputs);
  }, [selectedId, selectedInputs, results]);

  const rateNote = useMemo(() => rateRiseNote(selectedInputs), [selectedInputs]);
  // 1.3.3.4: the same explanation for the whole portfolio, so a rate rise that barely moves the answer is not a puzzle.
  const pfRateNote = useMemo(() => {
    const notes = savedDeals.map((d) => rateRiseNote(d.inputs)).filter(Boolean), full = notes.filter((x) => x.full).length, some = notes.length - full;
    if (!notes.length) return null;
    const loans = (k) => (savedDeals.length === 1 ? "The portfolio's one loan" : `${k} of the ${savedDeals.length} loans`);
    return `${[full ? `${loans(full)} ${full === 1 ? "has" : "have"} a rate cap or swap that keeps a rise in rates from the borrower in every year` : null, some ? `${loans(some)} ${some === 1 ? "is" : "are"} protected in some years` : null].filter(Boolean).join(", and ")}, so a rise in rates moves the portfolio's return less than it would on unhedged loans. Open an asset to see its loan.`;
  }, [savedDeals]);
  const baseExitCap = selectedInputs.exitCapRatePct ?? 0;

  // 1.2.12 (your choice 4): the simulation runs by itself a moment after a factor, a volatility or the asset changes.
  useEffect(() => {
    if (isPortfolio || isBaseCase || sim?.key === simKey) return undefined;
    const t = setTimeout(() => {
      try { setSim({ key: simKey, ...simulate(selectedInputs, currentFactors, { vol, corr: DEFAULT_CORR, paths: 2000, seed: 7 }) }); } catch (e) { setSim({ key: simKey, error: e.message }); }
    }, 500);
    return () => clearTimeout(t);
  }, [simKey, isBaseCase, isPortfolio]); // eslint-disable-line react-hooks/exhaustive-deps

  // 1.2.19 (user, 12/1): return for the risk taken, for this asset. The outcomes are the simulation's own draws with
  // no factor moved (the same draws whatever the stress, so the card does not change as the sliders move).
  const [dist, setDist] = useState(null);
  const distKey = `${selectedId}|${volKey}`;
  useEffect(() => {
    if (isPortfolio || dist?.key === distKey) return undefined;
    const t = setTimeout(() => {
      try { setDist({ key: distKey, outcomes: simulate(selectedInputs, DEFAULT_FACTORS, { vol, corr: DEFAULT_CORR, paths: 2000, seed: 7 }).outcomes }); } catch (e) { setDist({ key: distKey, error: e.message }); }
    }, 700);
    return () => clearTimeout(t);
  }, [distKey, isPortfolio]); // eslint-disable-line react-hooks/exhaustive-deps
  const distNow = dist?.key === distKey ? dist : null;
  const [riskEdits, setRiskEdits] = useState({}); // { [asset]: { rf, target } }: typed here, for this visit
  // Portfolio IRR on quarterly dated flows (each asset from its acquisition date), matching Portfolio Return.
  const basePortfolioIRR = useMemo(
    () => savedPortfolioIrr(savedDeals, fundTerms),
    [savedDeals, fundTerms]
  );
  // For the whole portfolio the risk-free rate is the forward curve over the assets' average hold, and the target
  // starts at the plan's own portfolio IRR (a portfolio has no business plan target of its own).
  const pfHold = useMemo(() => Math.round(savedDeals.reduce((a, d) => a + (Number(d.inputs?.holdPeriodYears) || 5), 0) / (savedDeals.length || 1)), [savedDeals]);
  const rf0 = useMemo(() => defaultRiskFree(isPortfolio ? { holdPeriodYears: pfHold } : selectedInputs, { todayISO: todayLocalISO(), curve }), [selectedInputs, curve, isPortfolio, pfHold]);
  const target0 = useMemo(() => (isPortfolio ? { pct: Number.isFinite(basePortfolioIRR) ? Math.round(basePortfolioIRR * 10) / 10 : NaN, source: "the plan's own portfolio IRR" } : defaultTarget(selectedInputs, selectedBaseResults?.returns?.irr)), [selectedInputs, selectedBaseResults, isPortfolio, basePortfolioIRR]);
  const rfPct = riskEdits[selectedId]?.rf ?? rf0.pct, targetPct = riskEdits[selectedId]?.target ?? target0.pct;

  // The portfolio's simulation (lib/stressPortfolio.js): a thousand years, every market taking the same draw. It is
  // worked in steps so the page stays responsive, once for the portfolio as it is; a stress only moves where the
  // stressed IRR falls among those years.
  const volEditKey = JSON.stringify(volEdits);
  const pfToken = useMemo(() => ({}), [savedDeals, market, fundTerms]); // eslint-disable-line react-hooks/exhaustive-deps -- a new token when the assets or the market data change
  const [pfSim, setPfSim] = useState(null);
  const [pfProgress, setPfProgress] = useState(0);
  useEffect(() => {
    if (!isPortfolio || pfSim?.token === pfToken) return undefined;
    let stop = false, runner;
    try { runner = portfolioSimulator(savedDeals, { market, terms: fundTerms }); } catch (e) { setPfSim({ token: pfToken, error: e.message }); return undefined; }
    const tick = () => {
      if (stop) return;
      if (runner.step(25)) { setPfSim({ token: pfToken, outcomes: runner.outcomes(), unworkable: runner.unworkable() }); return; }
      setPfProgress(runner.progress());
      setTimeout(tick, 0);
    };
    setPfProgress(0);
    const t = setTimeout(tick, 300);
    return () => { stop = true; clearTimeout(t); };
  }, [isPortfolio, pfToken]); // eslint-disable-line react-hooks/exhaustive-deps
  const pfSimNow = pfSim?.token === pfToken ? pfSim : null;
  const ra = useMemo(() => {
    const outcomes = isPortfolio ? pfSimNow?.outcomes : distNow?.outcomes;
    return outcomes ? riskAdjusted(outcomes, { riskFreePct: rfPct, targetPct }) : null;
  }, [distNow, pfSimNow, isPortfolio, rfPct, targetPct]);
  // 1.2.20: "Reset all": the factors, the standard deviations typed in the table, and the two rates of the risk-adjusted card.
  // On the whole portfolio "Reset all" also clears every asset's own stress.
  const nothingChanged = (isPortfolio ? isBaseCase : slidersAtZero) && Object.keys(volEdits).length === 0 && Object.keys(riskEdits[selectedId] ?? {}).length === 0;
  const resetAll = () => { resetCurrentFactors(); if (isPortfolio) setFactorsById({}); setVolEdits({}); setRiskEdits((prev) => ({ ...prev, [selectedId]: {} })); setSim(null); };
  const setRisk = (k, v) => setRiskEdits((prev) => { const cur = { ...(prev[selectedId] ?? {}) }; if (v === "" || !Number.isFinite(Number(v))) delete cur[k]; else cur[k] = Number(v); return { ...prev, [selectedId]: cur }; });

  // ── Stress selected asset ─────────────────────────────────────────────────
  const stressedSelectedInputs = useMemo(
    () => applyStress(selectedInputs, currentFactors),
    [selectedInputs, currentFactors]
  );
  const stressedSelectedResults = useMemo(
    () => underwrite(stressedSelectedInputs),
    [stressedSelectedInputs]
  );

  // ── Stress each asset of the portfolio: what it carries from the whole portfolio, plus its own ──
  const stressedSavedDeals = useMemo(
    () => savedDeals.map((deal) => stressedDeal(deal, addFactors(portfolioFactorsFor(pf, deal.id), factorsById[deal.id] ?? DEFAULT_FACTORS), todayLocalISO(), fundTerms)),
    [savedDeals, factorsById, pf]
  );
  const stressedPortfolioIRR = useMemo(
    () =>
      xirr(
        stressedSavedDeals.flatMap((d) => stressedEvents(d, fundTerms))
      ) * 100,
    [stressedSavedDeals, fundTerms]
  );
  // The whole portfolio's page: each asset in the plan and under the stress, the lowest IRR and the lowest DSCR.
  // Each asset with no factor moved: the base of the whole portfolio's page and of the per-asset table (1.3.3.5.2, E53).
  const baseSavedDeals = useMemo(() => baseDeals(savedDeals, todayLocalISO(), fundTerms), [savedDeals, fundTerms]);
  const pfBase = useMemo(() => summarise(baseSavedDeals, fundTerms), [baseSavedDeals, fundTerms]);
  const pfNow = useMemo(() => summarise(stressedSavedDeals, fundTerms), [stressedSavedDeals, fundTerms]);
  const pfDist = useMemo(() => (pfSimNow?.outcomes ? distribution(pfSimNow.outcomes, stressedPortfolioIRR, pfSimNow.unworkable) : null), [pfSimNow, stressedPortfolioIRR]);

  // 1.2.35: the answer at the top: the stressed IRR, its change against the plan, and the odds of a return this bad.
  const answerIrr = isPortfolio ? (isBaseCase ? basePortfolioIRR : stressedPortfolioIRR) : stressedSelectedResults.returns.irr;
  const answerBase = isPortfolio ? basePortfolioIRR : selectedBaseResults.returns.irr;
  const answerDelta = answerIrr - answerBase;
  // The odds of a return this bad or worse: the asset's simulation, or the portfolio's.
  const answerSim = isPortfolio ? (pfSimNow?.error ? pfSimNow : pfDist) : simNow;
  const noOdds = !!answerSim && !answerSim.error && answerSim.probWorse == null; // the stressed return cannot be worked
  const answerBand = !isBaseCase && answerSim && !answerSim.error && !noOdds ? bandOfProb(answerSim.probWorse) : null;
  const working = isPortfolio && pfProgress > 0 ? `Working out the odds… ${Math.round(pfProgress * 100)}%` : "Working out the odds…";
  const assetWord = `${savedDeals.length} asset${savedDeals.length !== 1 ? "s" : ""}`;
  // A factor's line under its name. On the whole portfolio it says who takes the move; on an asset that carries a
  // move from the whole portfolio it says how much, and the total.
  const sub = (k, portfolioText, assetText) => (isPortfolio ? portfolioText : pfCarried[k] ? `${assetText} · ${moveText(k, pfCarried[k])} from the whole portfolio, ${moveText(k, currentFactors[k])} in total` : assetText);
  const rowOdds = (k) => (isPortfolio ? { sigma: null, odds: null, hist: null, hideOdds: true } : { sigma: sig[k], odds: odds[k], hist: hOdds[k] });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-gray-900">Return Stress Testing</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Adjust risk factors below to see how returns shift under adverse scenarios.
            Base case values shown in grey; stressed values in colour.
          </p>
          <HowThisWorks tab="stress" />
        </div>
        <div className="flex min-w-0 max-w-full items-center gap-2 sm:shrink-0">
          <select data-view data-testid="stress-picker" data-chosen-asset={activeInFund ? activeId : "active"} aria-label="Stress the whole portfolio or one asset"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-0 max-w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
          >
            {hasPortfolio && <option value={PORTFOLIO_ID}>{manyFunds ? "All portfolios" : "Whole portfolio"} · {assetWord}</option>}
            {!activeInFund && <option value="active">{inputs.propertyName || "Active Deal"}</option>}
            {savedDeals.map((d) => (
              <option key={d.id} value={d.id}>{d.inputs?.propertyName || "Unnamed"}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── 1.2.35 (design step 3): the answer first ── */}
      <div className="rounded-xl border border-gray-900 bg-white px-4 py-3" data-testid="stress-answer">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">{isPortfolio ? (isBaseCase ? "Portfolio IRR, base case" : pf.year ? `Portfolio IRR in a replay of ${pf.year}` : "Portfolio IRR under this stress") : isBaseCase ? "IRR, base case" : "IRR under this stress"} · {isPortfolio ? `${manyFunds ? "All portfolios" : "Whole portfolio"}, ${assetWord}` : selectedInputs.propertyName || "Unnamed"}</p>
        <p className="mt-0.5 text-[26px] font-bold leading-tight tabular-nums text-gray-900" data-testid="stress-answer-irr">{fmtPct(answerIrr)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-gray-700">
          <span data-testid="stress-answer-line">{isBaseCase ? "No factor is moved. Replay a year or move a factor below." : `${fmtPct(answerBase)} in the plan, ${signedChange(answerDelta, 1)} points`}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${answerBand ? BAND_CLS[answerBand.id] : "bg-gray-100 text-gray-700"}`} data-testid="stress-answer-odds" data-status={isBaseCase ? "base" : answerBand ? answerBand.id : "working"}>
            {isBaseCase ? "Base case" : answerSim?.error || noOdds ? "Odds not available" : !answerSim ? working : `${answerBand.label}: ${oddsText(answerSim.probWorse, { draws: answerSim.paths })}`}
          </span>
        </p>
      </div>

      {/* ── Selected Asset: Base vs. Stressed ──────────────────────────────── */}
      <div data-testid="stress-tiles">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(isPortfolio ? [
            { label: "Lowest asset IRR", base: pfBase.rows.find((r) => r.id === pfNow.lowestIrr?.id)?.irr ?? NaN, stressed: pfNow.lowestIrr?.irr ?? NaN, format: "pct", threshold: 14, note: pfNow.lowestIrr ? `${pfNow.lowestIrr.name}${Number.isFinite(pfNow.lowestIrr.irr) ? "" : ": no return under this stress"}` : undefined },
            { label: "Lowest DSCR", base: pfBase.rows.find((r) => r.id === pfNow.lowestDscr?.id)?.dscr ?? NaN, stressed: pfNow.lowestDscr?.dscr ?? NaN, format: "x", threshold: 1.25, note: pfNow.lowestDscr ? `${pfNow.lowestDscr.name} · hold year ${pfNow.lowestDscr.dscrYear ?? 1}` : undefined },
          ] : [
            {
              label: "Eq. Multiple",
              base: selectedBaseResults.returns.equityMultiple,
              stressed: stressedSelectedResults.returns.equityMultiple,
              format: "x",
              threshold: 2,
            },
            {
              label: "CoC Year 1",
              base: selectedBaseResults.returns.yearOneCashOnCash,
              stressed: stressedSelectedResults.returns.yearOneCashOnCash,
              format: "pct",
              threshold: 7,
            },
            {
              label: "DSCR",
              base: selectedBaseResults.debt.dscr,
              stressed: stressedSelectedResults.debt.dscr,
              format: "x",
              threshold: 1.25,
            },
            {
              label: "Portfolio IRR",
              base: hasPortfolio ? basePortfolioIRR : NaN,
              stressed: hasPortfolio ? (isBaseCase ? basePortfolioIRR : stressedPortfolioIRR) : NaN,
              format: "pct",
              threshold: 14,
            },
          ])
          .map(({ label, base, stressed, format, threshold, note }) => {
            const fmt_ = (v) => format === "pct" ? fmtPct(v) : format === "x" ? fmtX(v) : fmtM(v);
            const rawDelta = isFinite(stressed) && isFinite(base) ? stressed - base : NaN;
            const delta = Math.abs(rawDelta) < (format === "pct" ? 0.05 : 0.005) ? 0 : rawDelta; // a change that rounds to nothing is not shown as "-0.00x"
            const deltaStr = format === "pct" ? `${signedChange(delta, 1)}%` : `${signedChange(delta, 2)}x`;
            const good = isFinite(stressed) && stressed >= threshold;
            const worsened = isFinite(delta) && delta < 0;
            return (
              <div key={label} className="bg-white rounded-xl border border-gray-200 px-4 py-3" data-testid="stress-tile">
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-gray-300 tabular-nums">{fmt_(base)}</p>
                    <p className={`text-xl font-bold tabular-nums ${!isFinite(stressed) ? "text-gray-900" : good ? "text-emerald-700" : "text-red-600"}`} data-testid="stress-tile-value">
                      {fmt_(stressed)}
                    </p>
                  </div>
                  {!isBaseCase && isFinite(delta) && delta !== 0 && (
                    <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                      worsened ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                    }`}>
                      {deltaStr}
                    </span>
                  )}
                </div>
                {note && <p className="mt-0.5 break-words text-xs text-gray-500" data-testid="stress-tile-note">{note}</p>}
              </div>
            );
          })}
        </div>
      </div>

      {/* 1.3.3.4: what this asset carries from the whole portfolio's stress; its own sliders add to it. */}
      {!isPortfolio && !isZero(pfCarried) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-700" data-testid="pf-carried">
          <span><span className="font-semibold">From the whole portfolio{pf.year ? `, a replay of ${pf.year}` : ""}:</span> {factorsText(pfCarried)}</span>
          <button type="button" onClick={() => setSelectedId(PORTFOLIO_ID)} data-testid="pf-carried-change" className="font-semibold text-primary">Change</button>
        </div>
      )}

      {/* ── 1.2.18: replay a real year (user, 12/1: the named years and the five years before this one, rolling) ── */}
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5" data-testid="stress-replay">
        <div>
          <h3 className="text-sm font-semibold text-gray-700">Replay a real year</h3>
          <p className="text-xs text-gray-500">{isPortfolio ? "Each asset replays the year from its own market's history, so one market's year is not another's. Move a factor afterwards and the replay ends." : "Sets the factors to what actually happened in that year. Adjust them afterwards as you like."}</p>
          {/* user, 12/1: "add a brief how this works line to the replay years noting why they were chosen". */}
          <p className="mt-1 text-xs text-gray-500" data-testid="replay-why"><span className="font-medium text-gray-700">How this works:</span> 2005 is a boom year with rates rising, 2008 and 2009 are the financial crisis, and 2020 is the pandemic. The other years are the five before this one; they roll forward each January, so a whole recent market cycle is always here. &quot;Other&quot; has every year with history.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {years.map((y) => (
            <button key={y} type="button" onClick={() => runReplay(y)} data-testid={`replay-${y}`} aria-pressed={replayYear === y} data-on={replayYear === y} className="tog h-9">{y}</button>
          ))}
          {otherYears.length > 0 && (
            <select data-view aria-label="Replay another year" data-testid="replay-other" value={replayYear && otherYears.includes(replayYear) ? replayYear : ""} onChange={(e) => e.target.value && runReplay(Number(e.target.value))} className="h-9 rounded-full border border-gray-300 bg-white px-3 text-sm text-gray-700">
              <option value="">Other…</option>
              {otherYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </div>
        {isPortfolio && pf.year && (
          <div data-testid="replay-result">
            <p className="text-sm font-semibold text-gray-900">{pf.year}, as it happened in each asset&apos;s market</p>
            <div className="overflow-x-auto"><table className="mt-1 w-full text-xs tabular-nums">
              <thead className="text-gray-500"><tr><th className="text-left font-medium">Factor</th><th className="text-right font-medium">Move</th><th className="hidden pl-3 text-left font-medium sm:table-cell">Across the {assetWord}</th></tr></thead>
              <tbody>{pf.rows.map((r) => (
                <tr key={r.factor} className="border-t border-gray-100 align-top" data-testid="replay-row">
                  <td className="py-1 pr-2">{r.label}</td>
                  <td className={`whitespace-normal py-1 text-right ${r.moved ? "font-semibold text-gray-900" : "text-gray-500"}`}>{!r.moved ? "not moved" : r.same ? moveText(r.factor, r.value) : `${moveText(r.factor, r.min)} to ${moveText(r.factor, r.max)}`}<div className="font-normal text-gray-500 sm:hidden">{!r.moved ? "no history for the year" : r.same ? "the same in every market" : "each asset's own market"}</div></td>
                  <td className="hidden whitespace-normal py-1 pl-3 text-gray-500 sm:table-cell">{!r.moved ? "No history for the year" : r.same ? "the same in every market" : "each asset's own market"}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {(pf.partial ?? []).length > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="replay-partial">Not every asset&apos;s market has history for {pf.year}: {pf.partial.map((x) => `${x.name} (${x.labels.join(", ")})`).join("; ")}. Those factors are not moved for those assets.</p>}
            {pf.missing.length > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="replay-missing">A replay is only as complete as the history behind it. {pf.missing.join(", ")}: no history for {pf.year}, so {pf.missing.length === 1 ? "it is" : "they are"} not moved. Upload that history on Market Data and the replay uses it.</p>}
          </div>
        )}
        {replayed && (
          <div data-testid="replay-result">
            <p className="text-sm font-semibold text-gray-900">{replayed.year}, as it happened</p>
            <div className="overflow-x-auto"><table className="mt-1 w-full text-xs tabular-nums">
              <thead className="text-gray-500"><tr><th className="text-left font-medium">Factor</th><th className="text-right font-medium">Move</th><th className="pl-3 text-left font-medium">From</th></tr></thead>
              <tbody>{replayed.rows.map((r) => (
                <tr key={r.factor} className="border-t border-gray-100 align-top" data-testid="replay-row">
                  <td className="py-1 pr-2">{r.label}</td>
                  <td className={`py-1 text-right ${r.moved ? "font-semibold text-gray-900" : "text-gray-500"}`}>{r.moved ? moveText(r.factor, r.value) : "not moved"}</td>
                  <td className="whitespace-normal py-1 pl-3 text-gray-500">{r.moved ? `${r.detail} · ${r.from}` : r.detail}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {replayed.missing.length > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="replay-missing">A replay is only as complete as the history behind it. {replayed.missing.join(", ")}: no history for {replayed.year}, so {replayed.missing.length === 1 ? "it is" : "they are"} not moved. Upload that history on Market Data and the replay uses it.</p>}
          </div>
        )}
      </div>

      {/* ── Risk Factor Controls ─────────────────────────────────────────────── */}
      <div className="bg-gray-50 rounded-2xl border border-gray-200 p-5 space-y-5">
        {/* 1.2.12 (user, 12/1): "add a button on the top of the adjust factors to reset everything to their default levels of 0"; "Just name it Reset". It replaces the small Reset that sat beside the asset picker and showed only once a factor had been moved. */}
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-sm font-semibold text-gray-700">Risk Factor Adjustments</h3>
          <button type="button" onClick={resetCurrentFactors} disabled={slidersAtZero} data-testid="stress-reset" data-reset="stress" title={slidersAtZero ? "Every factor is at 0" : isPortfolio ? "Put every factor back to 0 for the whole portfolio" : "Put every factor back to 0 for this asset"} className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40">Reset</button>
          {/* 1.2.20 (user, 12/1: "can you add a button to the stress test to reset all values?"): everything on the tab back to where it started for this asset. */}
          <button type="button" onClick={resetAll} disabled={nothingChanged} data-testid="stress-reset-all" title={nothingChanged ? "Nothing on this tab has been changed" : "Every factor back to 0, your typed standard deviations back to the measured ones, and the risk-free rate and target back to where they started"} className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40">Reset all</button>
        </div>

        <FactorRow
          label="Higher Unit Vacancy"
          sublabel={sub("vacancyDelta", "Added to every asset's vacancy", "Added to base vacancy rate")}
          value={shownFactors.vacancyDelta}
          {...rowOdds("vacancyDelta")}
          onChange={setFactor("vacancyDelta")}
          min={0} max={30} step={1} suffix="%"
        />
        <div className="border-t border-gray-200" />
        <FactorRow
          label="Lower Rent Increases"
          sublabel={sub("rentEscDelta", "Subtracted from every asset's market rent growth", "Subtracted from market rent growth (below 0 = rents fall)")}
          value={shownFactors.rentEscDelta}
          {...rowOdds("rentEscDelta")}
          onChange={setFactor("rentEscDelta")}
          min={0} max={15} step={0.25} suffix="%"
        />
        <div className="border-t border-gray-200" />
        <FactorRow
          label="Interest Rate Rise"
          sublabel={sub("rateDelta", "Added to every loan: SOFR on a floating loan (its cap or swap still limits it), or the fixed rate", "Added to SOFR on a floating loan (a rate cap or swap limits it), or to a fixed rate")}
          value={shownFactors.rateDelta}
          {...rowOdds("rateDelta")}
          onChange={setFactor("rateDelta")}
          min={0} max={300} step={25} suffix=" bps"
        />
        {rateNote && !isPortfolio && <p data-testid="rate-rise-note" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{rateNote.text}</p>}
        {isPortfolio && pfRateNote && <p data-testid="pf-rate-note" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{pfRateNote}</p>}
        <div className="border-t border-gray-200" />
        <FactorRow
          label="Exit Cap Rate Expansion"
          sublabel={sub("exitCapDelta", "Added to every asset's exit cap rate", `Base: ${baseExitCap.toFixed(2)}% → stressed: ${(baseExitCap + currentFactors.exitCapDelta).toFixed(2)}%`)}
          value={shownFactors.exitCapDelta}
          {...rowOdds("exitCapDelta")}
          onChange={setFactor("exitCapDelta")}
          min={0} max={3} step={0.25} suffix="%"
        />
        <div className="border-t border-gray-200" />
        <FactorRow
          label="Operating Expense Overrun"
          sublabel={sub("opexDelta", "Applied to every asset's opex", "Applied to all opex line items")}
          value={shownFactors.opexDelta}
          {...rowOdds("opexDelta")}
          onChange={setFactor("opexDelta")}
          min={0} max={50} step={5} suffix="%"
        />
        <div className="border-t border-gray-200" />
        <FactorRow
          label="Construction / TI Overrun"
          sublabel={sub("constructionDelta", "Applied to every asset's construction and TI costs", "Applied to construction and TI costs")}
          value={shownFactors.constructionDelta}
          {...rowOdds("constructionDelta")}
          onChange={setFactor("constructionDelta")}
          min={0} max={50} step={5} suffix="%"
        />
      </div>

      {/* 1.3.3.4 (mockup A): each asset in the plan and under the stress; press one to open it with the stress on it. */}
      {isPortfolio && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5" data-testid="pf-assets">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-semibold text-gray-700">Each asset</h3>
            <p className="text-xs text-gray-500">plan → {isBaseCase ? "base case" : pf.year ? `${pf.year}` : "stressed"} IRR</p>
          </div>
          <ul className="mt-2 divide-y divide-gray-100">
            {pfNow.rows.map((r, i) => {
              const base = pfBase.rows[i]?.irr, own = ownStressIds.includes(r.id);
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)} data-testid="pf-asset-row" data-id={r.id} className="flex w-full items-baseline gap-3 py-2 text-left hover:bg-gray-50">
                    <span className="min-w-0 flex-1 text-sm font-medium text-gray-900">{r.name}{own && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800" data-testid="pf-own">own stress</span>}</span>
                    <span className="text-xs tabular-nums text-gray-500" data-testid="pf-asset-base">{fmtPct(base)}</span>
                    <span className={`w-14 text-right text-sm font-semibold tabular-nums ${isFinite(r.irr) && r.irr < 0 ? "text-red-600" : "text-gray-900"}`} data-testid="pf-asset-irr">{fmtPct(r.irr)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-gray-500">Press an asset to open it with this stress on it. A stress of its own adds to the portfolio&apos;s.</p>
        </div>
      )}

      <div className="space-y-2" data-testid="stress-folds">
      <Fold title="How unusual is this stress?" summary={isBaseCase ? "Base case: no factor is moved" : isPortfolio ? (pfDist ? (pfDist.probWorse == null ? "The portfolio's return cannot be worked under this stress" : `A portfolio return this bad or worse: ${oddsText(pfDist.probWorse, { draws: pfDist.paths })}`) : "Working it out…") : combined != null ? `All shocks together: ${combined.toFixed(1)}σ from the base case` : "The odds of these moves, and the standard deviations behind them"} testId="stress-fold-odds">
      {isPortfolio ? (
      <div className="space-y-3" data-testid="pf-odds">
        <HowThisWorks tab="stressodds" className="max-w-4xl" />
        <div className="rounded-xl border border-gray-200 px-4 py-3" data-testid="odds-return">
          <p className="text-xs text-gray-500">A portfolio return this bad or worse, by any mix of moves</p>
          {isBaseCase ? <p className="mt-1 text-sm text-gray-600">Move a factor or replay a year to see the odds.</p>
            : pfSimNow?.error ? <p className="mt-1 text-sm text-red-700">{pfSimNow.error}</p>
            : !pfDist ? <p className="mt-1 text-sm text-gray-600" data-testid="odds-working">{working}</p>
            : pfDist.probWorse == null ? <p className="mt-1 text-sm text-gray-600" data-testid="odds-none">The portfolio&apos;s return cannot be worked under this stress (the equity is gone), so there are no odds to give.</p>
            : <>
              <p className="mt-0.5 text-xl font-semibold text-gray-900 first-letter:uppercase" data-testid="odds-return-figure">{oddsText(pfDist.probWorse, { draws: pfDist.paths })}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-600"><OddsTag band={bandOfProb(pfDist.probWorse)} /><span>Portfolio IRR {fmtPct(stressedPortfolioIRR)} against {fmtPct(basePortfolioIRR)} in the plan</span></p>
            </>}
        </div>
        {pfDist && (
          <div className="space-y-1" data-testid="sim-result">
            <div className="flex h-16 items-end gap-px" role="img" aria-label="Simulated portfolio IRR distribution">
              {(() => { const mx = Math.max(...pfDist.histogram.map((h) => h.count), 1); return pfDist.histogram.map((h, i) => <div key={i} title={`${h.from.toFixed(1)}% to ${h.to.toFixed(1)}%: ${h.count}`} className={`flex-1 ${!isBaseCase && h.to <= stressedPortfolioIRR ? "bg-red-400" : "bg-blue-300"}`} style={{ height: `${(h.count / mx) * 100}%` }} />); })()}
            </div>
            <p className="text-xs text-gray-500">Portfolio IRR over {pfDist.paths.toLocaleString("en-US")} simulated years: 5th percentile {fmtPct(pfDist.p5)}, median {fmtPct(pfDist.p50)}, 95th {fmtPct(pfDist.p95)}; plan {fmtPct(basePortfolioIRR)}.{isBaseCase ? "" : " Red bars are as bad as the stress or worse."}</p>
          </div>
        )}
        <p className="text-xs text-gray-500" data-testid="pf-odds-note"><span className="font-medium text-gray-700">How this works:</span> in each simulated year every market takes the same draw, sized by that market&apos;s own history, so a bad year is bad for every asset at once. That is the cautious reading: if the markets moved independently, bad years would partly cancel out and the same stress would look rarer. The standard deviations are each asset&apos;s own market&apos;s; open an asset to see or change them. Odds are for one year; read them as a guide.</p>
      </div>
      ) : (<>
      {/* ── In standard deviations, and a simulation (phase U) ───────────────── */}
      <div className="space-y-3" data-testid="stress-sigma">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-gray-600" data-testid="combined-sigma">{isBaseCase ? "Base case" : combined != null ? `All shocks together: ${combined.toFixed(1)}σ from the base case` : ""}</span>
        </div>
        <HowThisWorks tab="stressodds" className="max-w-4xl" />
        {/* 1.2.12 (user, 12/1): two answers for the whole stress. */}
        <div className="grid gap-3 sm:grid-cols-2" data-testid="scenario-odds">
          <div className="rounded-xl border border-gray-200 px-4 py-3" data-testid="odds-return">
            <p className="text-xs text-gray-500">A return this bad or worse, by any mix of moves</p>
            {isBaseCase ? <p className="mt-1 text-sm text-gray-600">Move a factor to see the odds.</p>
              : !simNow ? <p className="mt-1 text-sm text-gray-600" data-testid="odds-working">Working it out…</p>
              : simNow.error ? <p className="mt-1 text-sm text-red-700">{simNow.error}</p>
              : <>
                <p className="mt-0.5 text-xl font-semibold text-gray-900 first-letter:uppercase" data-testid="odds-return-figure">{oddsText(simNow.probWorse, { draws: simNow.paths })}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-600"><OddsTag band={bandOfProb(simNow.probWorse)} /><span>IRR {fmtPct(simNow.stressed)} against {fmtPct(simNow.base)} in the plan</span></p>
              </>}
          </div>
          <div className="rounded-xl border border-gray-200 px-4 py-3" data-testid="odds-joint">
            <p className="text-xs text-gray-500">{!joint ? "The moves themselves" : joint.moved === 1 ? "This one move, this large or larger" : `These ${joint.moved} moves all together, each this large or larger`}</p>
            {!joint ? <p className="mt-1 text-sm text-gray-600">{isBaseCase ? "Move a factor to see the odds." : "Only moves that help are set, so no odds are shown."}</p>
              : <>
                <p className="mt-0.5 text-xl font-semibold text-gray-900 first-letter:uppercase" data-testid="odds-joint-figure">{oddsText(joint.prob, { draws: joint.draws })}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-600"><OddsTag band={joint.band} />{joint.moved > 1 && <span>Factors that move together are counted as such</span>}</p>
              </>}
          </div>
        </div>
        <p className="text-xs text-gray-500" data-testid="odds-note">Odds are for one year and for the direction that hurts. <span className="font-medium text-gray-700">Read them as a guide:</span> property markets have bad years more often than a bell curve says, so &quot;highly unlikely&quot; does not mean &quot;cannot happen&quot;.</p>
        <p className="text-xs text-gray-500">Each shock is a one-year move measured against that factor&apos;s volatility (one standard deviation of a year&apos;s move). Each comes from the best history there is: the asset&apos;s submarket on Market Data, then its metro, then its market from a data service you have uploaded, then a national public series, then a default, blended by years of data. You can edit any of them.</p>
        <div className="overflow-x-auto"><table className="w-full text-xs tabular-nums">
          <thead className="text-gray-500"><tr><th className="text-left font-medium">Factor</th><th className="text-left font-medium">1σ (one year)</th><th className="hidden text-left font-medium sm:table-cell">Source</th><th className="text-left font-medium">This stress</th></tr></thead>
          <tbody>{FACTORS.map((k) => (
            <tr key={k} className="border-t border-gray-100" data-testid="vol-row">
              {/* 1.2.13: on a phone the source sits under the factor's name, in full, instead of in a column cut off at the edge. */}
              {/* 1.2.14: the name's column is held narrow on a phone, so the figure beside it is on screen without swiping. */}
              <td className="w-[9.5rem] max-w-[9.5rem] whitespace-normal py-1 pr-2 align-top sm:w-auto sm:max-w-none">{FACTOR_LABELS[k]}<div className="whitespace-normal text-gray-500 sm:hidden" data-testid="vol-source-phone">{volEdits[k] != null ? "edited" : volInfo.source[k]}</div></td>
              <td className="py-1"><input aria-label={`${FACTOR_LABELS[k]} volatility`} type="number" step="any" value={Math.round(vol[k] * 100) / 100} onChange={(e) => { const v = Number(e.target.value); if (v > 0) setVolEdits({ ...volEdits, [k]: v }); setSim(null); }} className="w-20 rounded border border-gray-200 px-1.5 py-0.5" /> <span className="text-gray-500">{k === "rateDelta" ? "bp" : "%"}</span></td>
              <td className="hidden py-1 text-gray-500 sm:table-cell">{volEdits[k] != null ? "edited" : volInfo.source[k]}</td>
              <td className="py-1">{sig[k] ? `${sig[k] >= 0 ? "+" : ""}${sig[k].toFixed(1)}σ` : "—"}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {/* 1.2.18: the bell curve against what happened. */}
        <div data-testid="held-up">
          <h4 className="text-sm font-semibold text-gray-700">Has the bell curve held up?</h4>
          <p className="text-xs text-gray-500">The share of yearly moves beyond 1 and 2 standard deviations in the direction that hurts, counted from history. For rare moves, read the history line: it is counted, not assumed. A factor needs about {HISTORY_MIN_YEARS} years of history before it is shown.</p>
          <div className="overflow-x-auto"><table className="mt-1 w-full text-xs tabular-nums">
            <thead className="text-gray-500"><tr><th className="text-left font-medium">Share of years with a move</th><th className="text-right font-medium">beyond 1σ</th><th className="text-right font-medium">beyond 2σ</th></tr></thead>
            <tbody>
              <tr className="border-t border-gray-100"><td className="py-1">Bell curve expects</td><td className="py-1 text-right">{(held.expects.one * 100).toFixed(0)}%</td><td className="py-1 text-right">{(held.expects.two * 100).toFixed(1)}%</td></tr>
              {held.rows.map((r) => (
                <tr key={r.factor} className="border-t border-gray-100" data-testid="held-row">
                  <td className="whitespace-normal py-1 pr-2">{r.label}, happened{r.enough && <div className="text-gray-500">{r.n} yearly changes since {r.since} · {r.from}</div>}</td>
                  {r.enough
                    ? <><td className="py-1 text-right">{(r.one * 100).toFixed(0)}%</td><td className={`py-1 text-right ${r.two > held.expects.two ? "font-semibold text-gray-900" : ""}`}>{(r.two * 100).toFixed(1)}%</td></>
                    : <td colSpan={2} className="whitespace-normal py-1 text-right text-gray-500">{r.years ? `Needs more history (${Number.isInteger(r.years) ? r.years : r.years.toFixed(1)} of ${HISTORY_MIN_YEARS} years)` : "Needs history"}</td>}
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={simBusy} onClick={() => { setSimBusy(true); setTimeout(() => { try { setSim({ key: simKey, ...simulate(selectedInputs, currentFactors, { vol, corr: DEFAULT_CORR, paths: 2000, seed: 7 }) }); } catch (e) { setSim({ key: simKey, error: e.message }); } finally { setSimBusy(false); } }, 10); }} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">{simBusy ? "Simulating…" : "Run simulation (2,000 years)"}</button>
          {simNow && !simNow.error && <span className="text-xs font-semibold text-gray-800" data-testid="sim-headline">Stressed IRR {fmtPct(simNow.stressed)}: {isBaseCase ? "the base case" : oneInText(simNow)}</span>}
          {simNow?.error && <span className="text-xs text-red-700">{simNow.error}</span>}
        </div>
        {simNow && !simNow.error && (
          <div className="space-y-1" data-testid="sim-result">
            <div className="flex h-16 items-end gap-px" role="img" aria-label="Simulated IRR distribution">
              {(() => { const mx = Math.max(...simNow.histogram.map((h) => h.count), 1); return simNow.histogram.map((h, i) => <div key={i} title={`${h.from.toFixed(1)}% to ${h.to.toFixed(1)}%: ${h.count}`} className={`flex-1 ${h.to <= simNow.stressed ? "bg-red-400" : "bg-blue-300"}`} style={{ height: `${(h.count / mx) * 100}%` }} />); })()}
            </div>
            <p className="text-xs text-gray-500">Simulated IRR over {simNow.paths.toLocaleString("en-US")} one-year shock draws (factors moving together as they have historically): 5th percentile {fmtPct(simNow.p5)}, median {fmtPct(simNow.p50)}, 95th {fmtPct(simNow.p95)}; base {fmtPct(simNow.base)}. Red bars are as bad as the stressed case or worse.</p>
          </div>
        )}
      </div>
      </>)}
      </Fold>
      <Fold title="Risk-adjusted return" summary={!ra ? "Working it out…" : `Expected IRR ${fmtPct(ra.mean)} · Sharpe ${ra.sharpe == null ? "—" : fmt(ra.sharpe, 2)} · Sortino ${ra.sortino == null ? "—" : fmt(ra.sortino, 2)}`} testId="stress-fold-risk">
      {/* ── 1.2.19: risk-adjusted return, for this asset (mockup docs/mockups/riskadj_A) ── */}
      <div className="space-y-3" data-testid="stress-risk-adjusted">
        <div>
          <p className="text-xs text-gray-500">{isPortfolio ? `The whole portfolio, ${assetWord}` : selectedInputs.propertyName || "This asset"}: the return for the risk taken, from {ra ? ra.n.toLocaleString("en-US") : isPortfolio ? "1,000" : "2,000"} simulated outcomes with no factor moved{isPortfolio ? ", every market taking the same draw each year" : ""}.</p>
        </div>
        {(isPortfolio ? pfSimNow : distNow)?.error ? <p className="text-xs text-red-700">{(isPortfolio ? pfSimNow : distNow).error}</p> : !ra ? <p className="text-sm text-gray-600" data-testid="ra-working">{isPortfolio ? working.replace("Working out the odds", "Working it out") : "Working it out…"}</p> : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["ra-mean", "Expected IRR", fmtPct(ra.mean), `plan ${fmtPct(answerBase)}`],
                ["ra-sd", "Spread of outcomes", `${fmt(ra.sd, 1)} pts`, "one standard deviation"],
                ["ra-sharpe", "Sharpe ratio", ra.sharpe == null ? "—" : fmt(ra.sharpe, 2), "return over the risk-free rate, per point of risk"],
                ["ra-sortino", "Sortino ratio", ra.sortino == null ? "—" : fmt(ra.sortino, 2), "the same, counting only the shortfall below the target"],
              ].map(([id, l, v, sub]) => (
                <div key={id} className="rounded-xl border border-gray-200 px-3 py-2">
                  <p className="text-xs text-gray-500">{l}</p>
                  <p className="text-xl font-semibold tabular-nums text-gray-900" data-testid={id}>{v}</p>
                  <p className="text-xs text-gray-500">{sub}</p>
                </div>
              ))}
            </div>
            <div>
              <div className="flex h-16 items-end gap-0.5" role="img" aria-label="Simulated IRR outcomes" data-testid="ra-histogram">
                {(() => { const mx = Math.max(...ra.histogram.map((h) => h.count), 1); return ra.histogram.map((h, i) => <div key={i} title={`${h.from.toFixed(1)}% to ${h.to.toFixed(1)}%: ${h.count}`} data-zone={h.zone} className={`flex-1 rounded-t-sm ${h.zone === "loss" ? "bg-red-500" : h.zone === "below" ? "bg-amber-400" : "bg-blue-600"}`} style={{ height: `${Math.max(2, (h.count / mx) * 100)}%` }} />); })()}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-gray-500"><span>{fmtPct(ra.min)}</span><span>red: a loss · amber: below the target</span><span>{fmtPct(ra.max)}</span></div>
            </div>
            <div className="overflow-x-auto"><table className="w-full text-xs tabular-nums">
              <tbody>
                <tr className="border-t border-gray-100"><td className="whitespace-normal py-1.5 pr-2">Chance of missing the {fmtPct(ra.targetPct)} target</td><td className="py-1.5 text-right font-semibold text-gray-900" data-testid="ra-miss">{fmt(ra.missPct, 0)}%</td></tr>
                <tr className="border-t border-gray-100"><td className="whitespace-normal py-1.5 pr-2">Chance of losing money</td><td className="py-1.5 text-right" data-testid="ra-loss">{fmt(ra.lossPct, 0)}%</td></tr>
                <tr className="border-t border-gray-100"><td className="whitespace-normal py-1.5 pr-2">IRR in the worst 5% of outcomes</td><td className="py-1.5 text-right font-semibold text-gray-900" data-testid="ra-p5">{fmtPct(ra.p5)}</td></tr>
              </tbody>
            </table></div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600">
              <label className="flex items-center gap-1.5">Risk-free rate <input aria-label="Risk-free rate" type="number" step="0.05" value={rfPct} onChange={(e) => setRisk("rf", e.target.value)} className="w-20 rounded border border-gray-300 px-1.5 py-1 text-right" />%</label>
              <label className="flex items-center gap-1.5">Target IRR <input aria-label="Target IRR" type="number" step="0.5" value={Number.isFinite(targetPct) ? targetPct : ""} onChange={(e) => setRisk("target", e.target.value)} className="w-20 rounded border border-gray-300 px-1.5 py-1 text-right" />%</label>
            </div>
            <p className="text-xs text-gray-500" data-testid="ra-how"><span className="font-medium text-gray-700">How this works:</span> Sharpe is (expected IRR less the risk-free rate) divided by the spread of outcomes. Sortino divides by the shortfall below the target only, which is the fairer one for property: the upside is capped by leases and the downside is not. The risk-free rate starts at {rf0.source}{rf0.asOf ? ` (as of ${rf0.asOf})` : ""}; type another, such as a Treasury yield. The target starts at {target0.source}. What you type here is for this visit and is not saved. These are estimates from history and a bell curve: they rank assets better than they measure them.</p>
          </>
        )}
      </div>
      </Fold>
      {/* ── Portfolio: Base vs Stressed ──────────────────────────────────────── */}
      {hasPortfolio && (
        <Fold title="Portfolio impact" summary={`${savedDeals.length} asset${savedDeals.length !== 1 ? "s" : ""} · portfolio IRR ${fmtPct(basePortfolioIRR)}${isBaseCase ? "" : `, ${fmtPct(stressedPortfolioIRR)} stressed`}`} testId="stress-fold-portfolio">
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold text-gray-700">
              Portfolio Impact
              <span className="ml-2 text-xs font-normal text-gray-500">({savedDeals.length} saved asset{savedDeals.length !== 1 ? "s" : ""})</span>
            </h3>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-gray-500">Base Portfolio IRR</p>
                <p className={`text-base font-bold tabular-nums ${isFinite(basePortfolioIRR) && basePortfolioIRR >= 14 ? "text-emerald-700" : "text-red-600"}`}>
                  {fmtPct(basePortfolioIRR)}
                </p>
              </div>
              <div className="w-px h-8 bg-gray-200" />
              <div className="text-right">
                <p className="text-xs text-gray-500">Stressed Portfolio IRR</p>
                <p className={`text-base font-bold tabular-nums ${isFinite(stressedPortfolioIRR) && stressedPortfolioIRR >= 14 ? "text-emerald-700" : "text-red-600"}`}>
                  {isBaseCase ? <span className="text-gray-300">—</span> : fmtPct(stressedPortfolioIRR)}
                </p>
              </div>
              {!isBaseCase && isFinite(stressedPortfolioIRR) && isFinite(basePortfolioIRR) && (
                <>
                  <div className="w-px h-8 bg-gray-200" />
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Portfolio IRR Impact</p>
                    <p className={`text-base font-bold tabular-nums ${{ better: "text-emerald-700", worse: "text-red-600" }[changeTone(basePortfolioIRR, stressedPortfolioIRR, true, 1)] ?? "text-gray-900"}`}>
                      {(() => {
                        return `${signedChange(stressedPortfolioIRR - basePortfolioIRR, 1)}%`;
                      })()}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Per-asset comparison table */}
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-3 py-2 text-left font-semibold text-gray-500">Asset</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">IRR</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">Eq. Multiple</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">CoC Y1</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">DSCR</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">Equity Req.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {stressedSavedDeals.map((deal) => {
                  const b = baseSavedDeals.find((x) => x.id === deal.id)?.stressedMetrics ?? {};
                  const s = deal.stressedMetrics;
                  return (
                    <tr key={deal.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-gray-800">{deal.inputs.propertyName || "Unnamed"}</p>
                        {deal.inputs.fundName && (
                          <p className="text-xs text-gray-500">{deal.inputs.fundName}</p>
                        )}
                      </td>
                      <MetricPair base={b.irr} stressed={s.irr} format="pct" />
                      <MetricPair base={b.equityMultiple} stressed={s.equityMultiple} format="x" />
                      <MetricPair base={b.yearOneCashOnCash} stressed={s.yearOneCashOnCash} format="pct" />
                      <MetricPair base={b.dscr ?? NaN} stressed={s.dscr} format="x" />
                      <MetricPair base={b.equityRequired} stressed={s.equityRequired} format="$" higherIsBetter={false} />
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 border-t-2 border-gray-200">
                  <td className="px-3 py-2 font-semibold text-gray-700">Portfolio</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-xs text-gray-500">{fmtPct(basePortfolioIRR)}</span>
                      <span className={`text-sm font-bold ${isFinite(stressedPortfolioIRR) && stressedPortfolioIRR >= 14 ? "text-emerald-700" : "text-red-600"}`}>
                        {isBaseCase ? fmtPct(basePortfolioIRR) : fmtPct(stressedPortfolioIRR)}
                      </span>
                      {!isBaseCase && <Delta base={basePortfolioIRR} stressed={stressedPortfolioIRR} format="pct" />}
                    </div>
                  </td>
                  <td colSpan={4} />
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-xs text-gray-500">
            Grey = base case · Colour = stressed · Stressed IRR computed by re-running the full underwriting model with adjusted inputs.
            Portfolio IRR derived from year-by-year aggregation of all asset cash flows.
          </p>
        </div>
        </Fold>
      )}
      </div>

      {!hasPortfolio && (
        <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center">
          <p className="text-sm font-medium text-gray-500">No portfolio assets saved</p>
          <p className="text-xs text-gray-500 mt-1">
            Save deals in the Portfolio Return tab to see portfolio-level stress impact here.
          </p>
        </div>
      )}
    </div>
  );
}
