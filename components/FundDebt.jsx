"use client";

// Phase S: Portfolio Debt tab (Portfolio Management, after Portfolio Return). Every
// loan in the fund: maturity ladder, extension tests, refinance planner,
// rate exposure and caps, lender concentration. Read-only.
import HowThisWorks from "@/components/HowThisWorks";
import ResetButton from "@/components/ResetButton";
import { REFI_PLANNER_START, refiPlannerChanged } from "@/lib/reset";
import { portfolioRecourse } from "@/lib/loanRecourse";
import { sndaByLoan } from "@/lib/snda";
import { useMemo, useState } from "react";
import CardSwitch from "@/components/CardSwitch";
import { certificates, certificatesXlsx, extensionTest, fundDebtXlsx, fundLoans, fundLtvPct, lenderConcentration, maturityLadder, quarterEnds, rateExposure, refinance } from "@/lib/fundDebt";
import { downloadBlob } from "@/lib/fundTerms";
import { writeXlsx } from "@/lib/xlsx";
import { todayLocalISO } from "@/lib/today";

import { usDate as usDateOf } from "@/lib/format";
import { rateText } from "@/lib/refinance";
const money = (v) => (v == null || !Number.isFinite(v) ? "—" : `$${(v / 1e6).toFixed(2)}M`);
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}%`);
const x2 = (v) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(2)}x`);
const usDate = (iso) => usDateOf(iso); // lib/format.js (1.1.34)
const HEDGE = { floating: ["Floating", "bg-red-50 text-red-700"], capped: ["Capped", "bg-gray-100 text-gray-700"], swapped: ["Swapped", "bg-gray-100 text-gray-700"], fixed: ["Fixed", "bg-emerald-50 text-emerald-800"] };
const inp = "rounded border border-gray-200 px-1.5 py-0.5 text-xs";
const Card = ({ title, children, testid }) => <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid={testid}><h3 className="mb-2 text-sm font-semibold">{title}</h3>{children}</section>;

export default function FundDebt({ deals = [], funds = {}, marks = {}, todayISO = todayLocalISO(), children = null, onOpenLoan = null }) {
  const names = useMemo(() => [...new Set(deals.map((d) => d.inputs?.fundName).filter(Boolean))].sort(), [deals]);
  const [fund, setFund] = useState(names[0] ?? "");
  const [refiId, setRefiId] = useState("");
  const [cards, setCards] = useState(true); // 1.2.29 (design step 2): on a phone, the page's lists as cards (or the full tables)
  const [refiIn, setRefiIn] = useState({ ...REFI_PLANNER_START });
  const qs = quarterEnds(todayISO, 8);
  const [certQ, setCertQ] = useState(qs[0]);
  const [certLoan, setCertLoan] = useState("");
  const fd = deals.filter((d) => d.inputs?.fundName === fund);
  const loans = useMemo(() => fundLoans(fd, marks, todayISO, { fund: funds[fund] }), [fd, marks, todayISO, funds, fund]);
  if (!names.length) return <p className="text-xs text-gray-500">No fund assets yet.</p>;
  const ladder = maturityLadder(loans);
  const ex = rateExposure(loans, todayISO);
  const lc = lenderConcentration(loans);
  const total = ex.total;
  const wDscr = total ? loans.reduce((s, l) => s + (l.dscr ?? 0) * l.balance, 0) / total : null;
  const wLtv = fundLtvPct(loans); // 1.1.33: total debt over total value, as on Reports and Valuations
  const next18 = loans.filter((l) => l.currentMaturity && (Date.parse(l.currentMaturity) - Date.parse(todayISO)) / 86400000 <= 548);
  const refiLoan = loans.find((l) => l.id === refiId) ?? loans[0];
  const planned = loans.filter((l) => l.refinance && !l.refinanced); // 1.2.22: a refinance set up on the asset and still ahead
  const refi = refiLoan ? refinance(refiLoan, { ...refiIn, minDebtYieldPct: refiIn.minDebtYieldPct === "" ? null : Number(refiIn.minDebtYieldPct) }) : null;
  const maxBar = Math.max(1, ...ladder.map((y) => Math.max(y.current, y.extended)));

  return (
    <div className="space-y-4 text-gray-900" data-testid="fund-debt">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-[22px] leading-7 font-semibold">Portfolio Debt</h2><p className="text-xs text-gray-500">Every loan in the fund from each asset&apos;s debt inputs and model (the Debt tab stays for one asset&apos;s loan). As of {usDate(todayISO)}.</p><HowThisWorks tab="funddebt" /></div>
        <div className="flex items-center gap-2 text-xs">
          {names.length > 1 && <select data-view aria-label="Fund" value={fund} onChange={(e) => setFund(e.target.value)} className={inp}>{names.map((n) => <option key={n}>{n}</option>)}</select>}
          <button type="button" disabled={!loans.length} onClick={async () => { const { fundDebtPdf } = await import("@/lib/fundDebtPdf"); downloadBlob(await fundDebtPdf(fund, loans, todayISO), `${fund.replace(/[^\w-]+/g, "-")}-fund-debt-${todayISO}.pdf`); }} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Export PDF</button>
          <button type="button" disabled={!loans.length} onClick={async () => downloadBlob(await writeXlsx(fundDebtXlsx(fund, loans, todayISO), { sheetName: "Fund debt" }), `${fund.replace(/[^\w-]+/g, "-")}-fund-debt-${todayISO}.xlsx`)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Export Excel</button>
        </div>
      </div>
      {!loans.length ? <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">No loans on {fund}&apos;s owned assets.</p> : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="debt-summary">
            {[["Debt", money(total)], ["Loans", String(loans.length)], ["Weighted DSCR", x2(wDscr)], ["LTV (debt ÷ value)", pct(wLtv)], ["Floating (incl. capped)", pct(ex.floatingPct)], ["Maturing in 18 months", `${next18.length} · ${money(next18.reduce((s, l) => s + l.balance, 0))}`]].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"><p className="text-xs text-gray-500">{k}</p><p className="text-sm font-semibold tabular-nums">{v}</p></div>
            ))}
          </div>

          {/* 1.2.22 (user, 12/1: "move the debt refinancer tool be just below the Portfolio Debt Summary"). */}
          <Card title="Refinance planner" testid="debt-refi">
            <div className="flex flex-wrap items-end gap-2 text-xs">
              <label className="flex flex-col"><span className="text-xs text-gray-500">Loan</span><select aria-label="Refinance loan" value={refiLoan?.id ?? ""} onChange={(e) => setRefiId(e.target.value)} className={inp}>{loans.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
              {[["ratePct", "Rate (%)"], ["maxLtvPct", "Max LTV (%)"], ["minDscr", "Min DSCR"], ["amortYears", "Amortization (yrs)"], ["minDebtYieldPct", "Min debt yield (%)"]].map(([k, l]) => <label key={k} className="flex flex-col"><span className="text-xs text-gray-500">{l}</span><input aria-label={l} type="number" step="any" value={refiIn[k]} onChange={(e) => setRefiIn({ ...refiIn, [k]: e.target.value === "" ? "" : Number(e.target.value) })} className={`${inp} w-20`} /></label>)}
              {/* 1.3.3.2: the one Reset (lib/reset.js). The planner saves nothing, so it does not ask. */}
              <ResetButton page="refiplanner" changed={refiPlannerChanged(refiIn, refiId, loans[0]?.id)} onReset={() => { setRefiId(""); setRefiIn({ ...REFI_PLANNER_START }); }} />
            </div>
            {refi && (
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs tabular-nums" data-testid="refi-result">
                <dt className="text-gray-500">Value ({refiLoan.valueBasis})</dt><dd className="text-right">{money(refi.value)}</dd>
                <dt className="text-gray-500">Proceeds by LTV / DSCR{refi.byDy != null ? " / debt yield" : ""}</dt><dd className="text-right">{money(refi.byLtv)} / {money(refi.byDscr)}{refi.byDy != null ? ` / ${money(refi.byDy)}` : ""}</dd>
                <dt className="font-semibold">New loan ({refi.binding} binds)</dt><dd className="text-right font-semibold">{money(refi.proceeds)}</dd>
                <dt className="text-gray-500">Payoff of the current loan</dt><dd className="text-right">{money(refi.payoff)}</dd>
                <dt className="font-semibold">{refi.net >= 0 ? "Cash out" : "Equity needed (pay-down)"}</dt><dd className={`text-right font-semibold ${refi.net < 0 ? "text-red-700" : "text-emerald-700"}`}>{money(Math.abs(refi.net))}</dd>
                <dt className="text-gray-500">New debt service / DSCR</dt><dd className="text-right">{money(refi.debtService)} / {x2(refi.dscr)}</dd>
              </dl>
            )}
            {/* 1.2.22: a refinance already set up on an asset (Loan setup, 1.2.21), with the way to it. */}
            {planned.length > 0 && (
              <ul className="mt-3 space-y-1.5" data-testid="refi-planned">
                {planned.map((l) => (
                  <li key={l.id} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-gray-800" data-testid="refi-planned-row">
                    <span className="font-semibold">{l.refinance.status === "closed" ? "Closed, starts later" : "Planned"}:</span> {l.name}, {money(l.refinance.loanAmount)} {rateText(l.refinance)} from {l.inputs?.refinance?.date ? usDate(l.inputs.refinance.date) : `the end of year ${l.refinance.year}`}, {l.refinance.netProceeds >= 0 ? "net proceeds" : "cash to pay in"} {money(Math.abs(l.refinance.netProceeds))}.
                    {onOpenLoan && <button type="button" onClick={() => onOpenLoan(l.id)} className="ml-1 font-medium text-blue-700 underline" data-testid="refi-planned-open">Open its New Loan Setup</button>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="flex items-center justify-between gap-2 sm:hidden" data-testid="debt-card-bar"><span className="text-xs text-gray-600">{loans.length} loan{loans.length === 1 ? "" : "s"}{cards ? " · every column in Table" : ""}</span><CardSwitch cards={cards} onChange={setCards} /></div>
          <Card title="Loans" testid="debt-loans">
            <div className="overflow-x-auto"><table className={`w-full text-xs tabular-nums ${cards ? "card-list" : ""}`} data-testid="debt-loans-table">
              <thead className="text-gray-500"><tr>{["Asset", "Lender", "Balance", "Rate", "Maturity", "Fully extended", "Ext. left", "DSCR", "Break-even occ.", "Debt yield", "LTV", "Next extension test"].map((h) => <th key={h} className="px-1.5 py-1 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{loans.map((l) => {
                const e = extensionTest(l);
                return (
                  <tr key={l.id} className="border-t border-gray-100" data-testid="debt-loan-row">
                    <td data-card="title" className="px-1.5 py-1 font-medium">{l.name}</td><td data-card="Lender" data-card-wide="" className="px-1.5 py-1">{l.lender || <span className="text-gray-500">not entered</span>}</td><td data-card="Balance" className="px-1.5 py-1">{money(l.balance)}</td>
                    <td data-card="Rate" data-card-wide="" className="px-1.5 py-1"><span className={`rounded px-1 py-0.5 text-xs font-semibold ${HEDGE[l.hedge][1]}`}>{HEDGE[l.hedge][0]}</span> {l.floating ? `S+${l.spreadPct.toFixed(2)}%` : pct(l.fixedRatePct, 2)}</td>
                    <td data-card="Maturity" data-card-wide="" className="px-1.5 py-1">{usDate(l.currentMaturity)}</td><td className="px-1.5 py-1 text-gray-500">{usDate(l.finalMaturity)}</td><td className="px-1.5 py-1">{l.extensionsLeft}</td>
                    <td data-card="DSCR" className={`px-1.5 py-1 ${l.tests.minDscr && l.dscr < l.tests.minDscr ? "text-red-700 font-semibold" : ""}`}>{x2(l.dscr)}</td><td data-card="Break-even occ." data-card-wide="" className="px-1.5 py-1" data-testid="debt-break-even" title={l.breakEven ? `Occupancy ${l.breakEven.occupancyPct.toFixed(1)}%, cushion ${l.breakEven.cushionPts.toFixed(1)} points` : ""}>{l.breakEven ? <>{pct(l.breakEven.breakEvenPct)}{l.breakEven.status !== "ok" && <span className={`ml-1 rounded px-1 text-xs font-semibold ${l.breakEven.status === "red" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{l.breakEven.label}</span>}</> : "—"}</td><td className="px-1.5 py-1">{pct(l.debtYieldPct)}</td><td data-card="LTV" data-card-wide="" className="px-1.5 py-1">{pct(l.ltvPct)}<span className="block text-xs text-gray-500">{l.valueBasis}</span></td>
                    <td data-card="Next extension test" data-card-wide="" className="px-1.5 py-1" data-testid="ext-test">{e.status === "pass" ? <span className="text-emerald-700">Passes ({usDate(e.date)})</span> : e.status === "fail" ? <span className="font-semibold text-red-700" title={e.checks.filter((c) => !c.pass).map((c) => `${c.test} ${c.unit === "x" ? x2(c.value) : pct(c.value)} vs ${c.max ? "max" : "min"} ${c.unit === "x" ? x2(c.required) : pct(c.required)}`).join("; ")}>Fails: {e.checks.filter((c) => !c.pass).map((c) => c.test).join(", ")}</span> : <span className="text-gray-500">{e.status}</span>}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
            <p className="mt-1 text-xs text-gray-500">DSCR, break-even occupancy, debt yield and LTV in the current hold year from the model (break-even occupancy = (operating expenses + debt service) ÷ potential gross income; flagged when occupancy is within 10 points of it); value from the latest valuation mark (else cost). Extension tests project the asset&apos;s DSCR, debt yield and LTV at its next maturity against the loan&apos;s tests (the sizing constraints unless covenants are entered).</p>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Maturity ladder" testid="debt-ladder">
              <div className="space-y-1.5 text-xs">
                {ladder.map((y) => (
                  <div key={y.year} className="grid grid-cols-[3rem_1fr] items-center gap-2" data-testid="ladder-year">
                    <span className="font-semibold">{y.year}</span>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5"><div className="h-3 rounded bg-blue-600" style={{ width: `${(y.current / maxBar) * 100}%` }} title={y.currentLoans.join(", ")} /><span className="tabular-nums text-gray-700">{y.current ? `${money(y.current)} (${pct(y.currentPct, 0)})` : ""}</span></div>
                      <div className="flex items-center gap-1.5"><div className="h-2 rounded bg-blue-200" style={{ width: `${(y.extended / maxBar) * 100}%` }} title={y.extendedLoans.join(", ")} /><span className="tabular-nums text-gray-500">{y.extended ? `${money(y.extended)} if fully extended` : ""}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card title="Rate exposure and caps" testid="debt-rates">
              <div className="overflow-auto"><table className="w-full text-xs tabular-nums"><tbody>{ex.rows.map((r) => <tr key={r.key}><td className="py-0.5"><span className={`rounded px-1 py-0.5 text-xs font-semibold ${HEDGE[r.key][1]}`}>{r.label}</span></td><td className="py-0.5 text-right">{money(r.balance)}</td><td className="py-0.5 text-right">{pct(r.pct)}</td><td className="py-0.5 text-right text-gray-500">{r.loans} loan{r.loans === 1 ? "" : "s"}</td></tr>)}</tbody></table></div>
              {ex.caps.length > 0 && <div className="overflow-auto"><table className="mt-2 w-full text-xs tabular-nums"><thead className="text-gray-500"><tr><th className="text-left font-medium">Cap</th><th className="text-right font-medium">Notional</th><th className="text-right font-medium">Strike</th><th className="text-right font-medium">Expires</th></tr></thead><tbody>{ex.caps.map((c) => <tr key={c.name} className={c.months <= 6 ? "text-red-700" : ""}><td>{c.name}</td><td className="text-right">{money(c.notional)}</td><td className="text-right">{pct(c.strikePct, 2)}</td><td className="text-right">{usDate(c.expires)} ({c.months} mo){c.beforeMaturity ? " · before maturity" : ""}</td></tr>)}</tbody></table></div>}
            </Card>
          </div>

          {/* 1.2.5 (user, 11/30): recourse, guarantees and crossed loans, loan by loan, and the tightest covenant the guarantor must meet. */}
          {(() => { const pr = portfolioRecourse(loans.map((l) => ({ deal: fd.find((d) => d.id === l.id), loanAmount: l.loanAmount })).filter((x) => x.deal), fd); return (
            <Card title="Recourse and guarantees by loan" testid="debt-recourse">
              <div className="mb-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="debt-recourse-summary">
                {[["Recourse to the guarantor", pr.recourseLoans ? `${money(pr.recourseExposure)} on ${pr.recourseLoans} loan${pr.recourseLoans === 1 ? "" : "s"}` : "None beyond the carve-outs"], ["Tightest net worth covenant", pr.tightestNetWorth ? `${money(pr.tightestNetWorth.amount)} (${pr.tightestNetWorth.name})` : "Not entered"], ["Tightest liquidity covenant", pr.tightestLiquidity ? `${money(pr.tightestLiquidity.amount)} (${pr.tightestLiquidity.name})` : "Not entered"], ["Crossed loans", pr.crossedLoans ? `${pr.crossedLoans} loans in ${pr.crossedPairs} pair${pr.crossedPairs === 1 ? "" : "s"}` : "None"]].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"><p className="text-xs text-gray-500">{k}</p><p className="text-sm font-semibold">{v}</p></div>
                ))}
              </div>
              <div className="overflow-x-auto"><table className={`w-full text-xs tabular-nums ${cards ? "card-list" : ""}`} data-testid="debt-recourse-table">
                <thead className="text-gray-500"><tr>{["Asset", "Loan", "Recourse", "Guarantor answers for", "Bad boy guarantee", "Other guarantees", "Min. net worth", "Min. liquidity", "Crossed with"].map((h) => <th key={h} className="px-1.5 py-1 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
                <tbody>{pr.rows.map((r) => (
                  <tr key={r.dealId} className="border-t border-gray-100" data-testid="debt-recourse-row">
                    <td data-card="title" className="px-1.5 py-1 font-medium">{r.name}</td><td data-card="Loan" className="px-1.5 py-1">{money(r.loanAmount)}</td>
                    <td data-card="Recourse" className="px-1.5 py-1">{r.type ? <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${r.type === "non" ? "bg-emerald-100 text-emerald-800" : r.type === "partial" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}>{r.label}{r.type === "partial" && r.pct != null && r.amount == null ? ` ${r.pct}%` : ""}</span> : <span className="text-gray-500">not entered</span>}</td>
                    <td data-card="Guarantor answers for" data-card-wide="" className="px-1.5 py-1">{r.type === "non" ? "Carve-outs only" : r.exposure != null ? money(r.exposure) : "—"}</td>
                    <td data-card="Bad boy guarantee" data-card-wide="" className="px-1.5 py-1">{r.badBoyLabel ? <span title={r.guarantors.join(" · ") || undefined}>{r.badBoyLabel}</span> : <span className="text-gray-500">not entered</span>}</td>
                    <td className="px-1.5 py-1">{r.guarantees.filter((g) => g.given).map((g) => g.name.replace(/ guarantee| indemnity/, "")).join(", ") || (r.guarantees.every((g) => g.given === false) ? "None" : "—")}</td>
                    <td data-card="Min. net worth" className="px-1.5 py-1">{r.minNetWorth != null ? money(r.minNetWorth) : "—"}</td><td data-card="Min. liquidity" className="px-1.5 py-1">{r.minLiquidity != null ? money(r.minLiquidity) : "—"}</td>
                    <td data-card="Crossed with" data-card-wide="" className="px-1.5 py-1">{r.crossed.length ? <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800" data-testid="debt-crossed">Crossed: {r.crossed.map((c) => c.name).join(", ")}</span> : "—"}</td>
                  </tr>
                ))}</tbody>
              </table></div>
              <p className="mt-2 text-xs text-gray-500">Entered on each asset&apos;s Debt tab (Recourse and guarantees), from the loan document or by hand. The tightest covenant is the largest minimum any of these loans sets: meeting it meets them all.{pr.notEntered ? ` ${pr.notEntered} loan${pr.notEntered === 1 ? " has" : "s have"} nothing entered yet.` : ""}</p>
            </Card>
          ); })()}

          {/* 1.1.17: how much of each loan's rent is under a signed SNDA */}
          <Card title="SNDA coverage by loan" testid="debt-snda">
            <div className="overflow-x-auto"><table className={`w-full text-xs tabular-nums ${cards ? "card-list" : ""}`} data-testid="debt-snda-table">
              <thead className="text-gray-500"><tr>{["Asset", "Lender", "Loan", "Loan requires", "Required", "Signed", "Rent covered", "SF covered", "Status"].map((h) => <th key={h} className="px-1.5 py-1 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{sndaByLoan(loans, { todayISO }).map((c) => (
                <tr key={c.dealId} className="border-t border-gray-100" data-testid="debt-snda-row">
                  <td data-card="title" className="px-1.5 py-1 font-medium">{c.asset}</td><td data-card="Lender" className="px-1.5 py-1">{c.lender || <span className="text-gray-500">not entered</span>}</td><td data-card="Loan" className="px-1.5 py-1">{money(c.loan)}</td>
                  <td data-card="Loan requires" data-card-wide="" className="px-1.5 py-1">{c.ruleText}</td><td data-card="Required" className="px-1.5 py-1">{c.required}</td><td data-card="Signed" className="px-1.5 py-1">{c.signed}</td>
                  <td data-card="Rent covered" className="px-1.5 py-1">{c.rentCoveredPct == null ? "—" : pct(c.rentCoveredPct)}</td><td data-card="SF covered" className="px-1.5 py-1">{c.sfCoveredPct == null ? "—" : pct(c.sfCoveredPct)}</td>
                  <td data-card="chip" className="px-1.5 py-1"><span title={c.outstandingTenants.join(", ") || undefined} className={`rounded px-1.5 py-0.5 text-xs font-semibold ${c.status === "complete" ? "bg-emerald-100 text-emerald-800" : c.status === "outstanding" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-700"}`}>{c.label}</span></td>
                </tr>
              ))}</tbody>
            </table></div>
            <p className="mt-1 text-xs text-gray-500">An SNDA (subordination, non-disturbance and attornment agreement) is signed by tenant, landlord and lender. Which leases a loan requires one from is set on the Leases tab → SNDAs; with nothing set, none is assumed. Rent and SF covered: the share of occupied rent and SF under a signed SNDA.</p>
          </Card>

          <div>
            <Card title="Lender concentration" testid="debt-lenders">
              <div className="overflow-auto"><table className="w-full text-xs tabular-nums"><thead className="text-gray-500"><tr><th className="text-left font-medium">Lender</th><th className="text-right font-medium">Balance</th><th className="text-right font-medium">% of debt</th><th className="text-left pl-2 font-medium">Loans</th></tr></thead>
                <tbody>{lc.rows.map((r) => <tr key={r.lender} className="border-t border-gray-100"><td className="py-0.5">{r.lender}</td><td className="py-0.5 text-right">{money(r.balance)}</td><td className="py-0.5 text-right">{pct(r.pct)}</td><td className="py-0.5 pl-2 text-gray-500">{r.loans.join(", ")}</td></tr>)}</tbody></table></div>
              <p className="mt-1 text-xs text-gray-500">Concentration index (HHI) {lc.hhi.toLocaleString("en-US")}: 10,000 is one lender, lower is more spread. Lender names come from each asset&apos;s Debt inputs.</p>
            </Card>
          </div>
          <Card title="Covenant compliance certificates" testid="debt-certs">
            {(() => {
              const certs = certificates(fd.filter((d) => !certLoan || d.id === certLoan), marks, certQ);
              const fname = `covenant-certificates-${certLoan ? (certs[0]?.asset ?? "loan").replace(/[^\w-]+/g, "-") : fund.replace(/[^\w-]+/g, "-")}-${certQ}`;
              return (
                <>
                  <div className="flex flex-wrap items-end gap-2 text-xs">
                    <label className="flex flex-col"><span className="text-xs text-gray-500">Quarter ended</span><select data-view aria-label="Certificate quarter" value={certQ} onChange={(e) => setCertQ(e.target.value)} className={inp}>{qs.map((q) => <option key={q} value={q}>{usDate(q)}</option>)}</select></label>
                    <label className="flex flex-col"><span className="text-xs text-gray-500">Loan</span><select data-view aria-label="Certificate loan" value={certLoan} onChange={(e) => setCertLoan(e.target.value)} className={inp}><option value="">All loans</option>{loans.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
                    <button type="button" disabled={!certs.length} onClick={async () => { const { certificatesPdf } = await import("@/lib/fundDebtPdf"); downloadBlob(await certificatesPdf(certs), `${fname}.pdf`); }} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Certificates PDF</button>
                    <button type="button" disabled={!certs.length} onClick={async () => downloadBlob(await writeXlsx(certificatesXlsx(certs), { sheetName: "Certificates" }), `${fname}.xlsx`)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40">Certificates Excel</button>
                  </div>
                  {certs.length === 0 ? <p className="mt-2 text-xs text-gray-500">No loans in place at {usDate(certQ)}.</p> : (
                    <div className="overflow-auto"><table className="mt-2 w-full text-xs tabular-nums"><thead className="text-gray-500"><tr><th className="text-left font-medium">Asset</th><th className="text-left font-medium">Lender</th>{certs[0].rows.map((r) => <th key={r.test} className="text-right font-medium">{r.test.replace(/ \(.*\)/, "")}</th>)}<th className="text-right font-medium">Status</th></tr></thead>
                      <tbody>{certs.map((c) => (
                        <tr key={c.dealId} className="border-t border-gray-100" data-testid="cert-row">
                          <td className="py-0.5">{c.asset}</td><td className="py-0.5 text-gray-500">{c.lender || "—"}</td>
                          {c.rows.map((r) => <td key={r.test} className={`py-0.5 text-right ${r.pass ? "" : "font-semibold text-red-700"}`}>{r.unit === "x" ? x2(r.actual) : pct(r.actual)} <span className="text-xs text-gray-500">{r.kind === "min" ? "≥" : "≤"} {r.unit === "x" ? x2(r.required) : pct(r.required)}</span></td>)}
                          <td className={`py-0.5 text-right font-semibold ${c.compliant ? "text-emerald-700" : "text-red-700"}`}>{c.compliant ? "In compliance" : "Breach"}</td>
                        </tr>
                      ))}</tbody></table></div>
                  )}
                  <p className="mt-1 text-xs text-gray-500">Each certificate tests the quarter&apos;s DSCR, debt yield and LTV (model NOI for that hold year; the latest valuation at the quarter end) against the loan&apos;s covenants, with the calculation and a signature block. Review against the loan agreement&apos;s definitions before signing.</p>
                </>
              );
            })()}
          </Card>
          {children}
        </>
      )}
    </div>
  );
}
