"use client";

// 1.2.5 (user, 11/30; mockup docs/mockups/loans_123_A-loan, B-source): the
// Debt tab's "Recourse and guarantees". What the loan asks of the people
// behind it: recourse, the bad boy guarantee and who gives it, the other
// guarantees, the guarantor's covenants, and the loans it is crossed with.
// Each term is read from the term sheet or loan agreement (Documents, review
// and apply) or typed here; a chip says which, and a term read from a
// document shows the document's own words. lib/loanRecourse.js.
import { useState } from "react";
import MoneyInput from "@/components/MoneyInput";
import { BAD_BOY_BY, CROSS_TYPES, RECOURSE_TYPES, fieldSource, fromDocument, recourseOf, setByHand, sourceLabel } from "@/lib/loanRecourse";

const usd = (n) => (n == null || !isFinite(n) ? "—" : `$${Math.round(n).toLocaleString("en-US")}`);
const numOf = (s) => (s === "" || s == null ? null : Number(s));
const inp = "rounded border border-gray-300 bg-white px-2 py-1 text-sm disabled:bg-gray-50";
const GH = ({ children }) => <p className="border-t border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600">{children}</p>;

// Module-level, so a box being typed in is not rebuilt (and does not lose focus) on each keystroke.
const Source = ({ lt, field }) => { const s = fieldSource(lt, field); if (!s) return null; return <span data-testid="lr-source" data-source={s} className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${fromDocument(s) ? "bg-primary-soft text-blue-900" : "bg-gray-100 text-gray-700"}`}>{sourceLabel(s)}</span>; };
const Quote = ({ lt, field }) => (fromDocument(fieldSource(lt, field)) && lt.recourseQuotes?.[field] ? <span className="mt-0.5 block text-xs italic text-gray-500" data-testid="lr-quote">&ldquo;{lt.recourseQuotes[field]}&rdquo;</span> : null);
const Row = ({ lt, testId, label, sub, value, field, children }) => (
  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-gray-100 px-3 py-2 text-sm" data-testid={testId}>
    <span className="min-w-0 flex-1">{label}{sub ? <span className="block text-xs text-gray-500">{sub}</span> : null}{field ? <><Quote lt={lt} field={field} /><Source lt={lt} field={field} /></> : null}</span>
    <span className="shrink-0 text-right font-semibold">{children ?? value}</span>
  </div>
);

export default function LoanRecourse({ deal, deals = [], loanAmount = null, canEdit = false, onChange = null, onOpenDocuments = null }) {
  const lt = deal.inputs.loanTerms ?? {};
  const r = recourseOf(deal, { deals, loanAmount });
  const [editing, setEditing] = useState(false);
  const edit = editing && canEdit && !!onChange;
  const set = (patch) => onChange?.((cur) => ({ ...cur, loanTerms: setByHand(cur.loanTerms, patch) }));
  const others = deals.filter((d) => d.id !== deal.id && d.inputs?.fundName && d.inputs.fundName === deal.inputs.fundName).sort((a, b) => (a.inputs.propertyName || "").localeCompare(b.inputs.propertyName || ""));
  const mineIds = Array.isArray(lt.crossedWith) ? lt.crossedWith : [];
  const anyDoc = !!(lt.docId || lt.termSheetDocId);

  return (
    <section className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-900" data-testid="loan-recourse">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2.5">
        <div>
          <h3 className="text-sm font-semibold">Recourse and guarantees</h3>
          <p className="text-xs text-gray-500">{r.entered ? "What this loan asks of the people behind it." : "Nothing entered yet for this loan."} {anyDoc ? "Terms read from the loan document show its own words." : "With a term sheet or loan agreement on Documents, Claude reads these for you to check and apply; with none, type them here."}</p>
        </div>
        <div className="flex gap-2">
          {onOpenDocuments && !anyDoc && <button type="button" onClick={onOpenDocuments} className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700">Documents</button>}
          {canEdit && onChange && <button type="button" data-testid="lr-edit" onClick={() => setEditing((e) => !e)} className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${editing ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white text-gray-700"}`}>{editing ? "Done" : r.entered ? "Edit by hand" : "Enter by hand"}</button>}
        </div>
      </div>

      <GH>Recourse</GH>
      <Row lt={lt} testId="lr-recourse" label="Recourse" sub={r.detail} field="recourse">
        {edit ? <select aria-label="Recourse" value={r.type} onChange={(e) => set({ recourse: e.target.value || null })} className={inp}><option value="">Not entered</option>{RECOURSE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : r.label || <span className="font-normal text-gray-500">Not entered</span>}
      </Row>
      {(r.type === "partial" || (edit && r.type === "partial")) && (<>
        <Row lt={lt} testId="lr-recourse-pct" label="Recourse, percent of the loan" field="recoursePct">{edit ? <span className="flex items-center gap-1"><input aria-label="Recourse percent" type="number" step="5" value={lt.recoursePct ?? ""} onChange={(e) => set({ recoursePct: numOf(e.target.value) })} className={`${inp} w-20 text-right`} /><span className="text-xs font-normal text-gray-500">%</span></span> : r.pct != null ? `${r.pct}%` : "—"}</Row>
        <Row lt={lt} testId="lr-recourse-amount" label="Recourse, dollar amount" sub="Used in place of the percent when typed" field="recourseAmount">{edit ? <MoneyInput aria-label="Recourse amount" type="number" value={lt.recourseAmount ?? ""} onChange={(e) => set({ recourseAmount: numOf(e.target.value) })} className={`${inp} w-32 text-right`} /> : r.amount != null ? usd(r.amount) : "—"}</Row>
      </>)}
      {r.exposure != null && r.type !== "non" && <Row lt={lt} testId="lr-exposure" label="The guarantor answers for" sub={loanAmount != null ? `Of a ${usd(loanAmount)} loan` : ""} value={usd(r.exposure)} />}

      <GH>Bad boy (carve-out) guarantee</GH>
      <Row lt={lt} testId="lr-badboy" label="Given by" field="badBoyBy" sub={!edit && r.guarantors.length ? <>{r.badBoyBy !== "principal" && r.guarantorEntity ? <span className="block">GP entity: {r.guarantorEntity}</span> : null}{r.badBoyBy !== "gp" && r.guarantorPrincipal ? <span className="block">GP Principal: {r.guarantorPrincipal}</span> : null}</> : null}>
        {edit ? <select aria-label="Bad boy guarantee given by" value={r.badBoyBy} onChange={(e) => set({ badBoyBy: e.target.value || null })} className={inp}><option value="">Not entered</option>{BAD_BOY_BY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : r.badBoyLabel || <span className="font-normal text-gray-500">Not entered</span>}
      </Row>
      {edit && r.badBoyBy !== "principal" && <Row lt={lt} testId="lr-entity" label="GP entity's name" field="guarantorEntity"><input aria-label="GP entity name" value={lt.guarantorEntity ?? ""} onChange={(e) => set({ guarantorEntity: e.target.value })} className={`${inp} w-52`} /></Row>}
      {edit && r.badBoyBy !== "gp" && <Row lt={lt} testId="lr-principal" label="GP Principal's name" field="guarantorPrincipal"><input aria-label="GP Principal name" value={lt.guarantorPrincipal ?? ""} onChange={(e) => set({ guarantorPrincipal: e.target.value })} className={`${inp} w-52`} /></Row>}

      <GH>Other guarantees</GH>
      {r.guarantees.map((g) => (
        <Row lt={lt} key={g.key} testId={`lr-${g.key}`} label={g.name} sub={!edit && g.given ? g.by || "Guarantor not entered" : null} field={g.flag}>
          {edit ? <span className="flex flex-wrap items-center justify-end gap-1.5"><select aria-label={g.name} value={g.given == null ? "" : g.given ? "yes" : "no"} onChange={(e) => set({ [g.flag]: e.target.value === "" ? null : e.target.value === "yes" })} className={inp}><option value="">Not entered</option><option value="yes">Yes</option><option value="no">No</option></select>{g.given && <input aria-label={`${g.name} given by`} placeholder="Given by" value={g.by} onChange={(e) => set({ [g.byField]: e.target.value })} className={`${inp} w-52`} />}</span> : g.given == null ? <span className="font-normal text-gray-500">Not entered</span> : g.given ? "Yes" : "No"}
        </Row>
      ))}

      <GH>Guarantor covenants</GH>
      <Row lt={lt} testId="lr-networth" label="Minimum net worth" field="guarantorMinNetWorth">{edit ? <MoneyInput aria-label="Minimum net worth" type="number" value={lt.guarantorMinNetWorth ?? ""} onChange={(e) => set({ guarantorMinNetWorth: numOf(e.target.value) })} className={`${inp} w-36 text-right`} /> : r.minNetWorth != null ? usd(r.minNetWorth) : <span className="font-normal text-gray-500">Not entered</span>}</Row>
      <Row lt={lt} testId="lr-liquidity" label="Minimum liquidity" field="guarantorMinLiquidity">{edit ? <MoneyInput aria-label="Minimum liquidity" type="number" value={lt.guarantorMinLiquidity ?? ""} onChange={(e) => set({ guarantorMinLiquidity: numOf(e.target.value) })} className={`${inp} w-36 text-right`} /> : r.minLiquidity != null ? usd(r.minLiquidity) : <span className="font-normal text-gray-500">Not entered</span>}</Row>

      <GH>Crossed with</GH>
      {r.crossed.length === 0 && !edit && <p className="border-t border-gray-100 px-3 py-2 text-sm text-gray-600" data-testid="lr-not-crossed">Not crossed with another loan.</p>}
      {!edit && r.crossed.map((c) => <Row lt={lt} key={c.dealId} testId="lr-crossed" label={c.name} sub={`${c.lender ? `${c.lender} · ` : ""}same portfolio (${deal.inputs.fundName})${c.from === "the other loan" ? " · stated on that loan" : ""}`} value={c.typeLabel} field={c.from === "this loan" ? (lt.crossedWithNames ? "crossedWithNames" : null) : null} />)}
      {edit && (<>
        <div className="border-t border-gray-100 px-3 py-2 text-sm" data-testid="lr-cross-edit">
          <p className="text-xs text-gray-500">The other assets of {deal.inputs.fundName || "this portfolio"} whose loans are crossed with this one. Crossing is two-way: it shows on both loans.</p>
          {others.length === 0 ? <p className="mt-1 text-xs text-gray-600">This portfolio has no other asset.</p> : <div className="mt-1 flex flex-col gap-1">{others.map((o) => { const stated = r.crossed.find((c) => c.dealId === o.id); const theirs = stated && stated.from === "the other loan"; const byName = stated && !mineIds.includes(o.id) && !theirs; return (
            <label key={o.id} className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label={`Crossed with ${o.inputs.propertyName}`} checked={!!stated} disabled={theirs || byName} onChange={(e) => set({ crossedWith: e.target.checked ? [...mineIds, o.id] : mineIds.filter((x) => x !== o.id) })} />{o.inputs.propertyName}{theirs ? <span className="text-xs text-gray-500">(stated on that loan)</span> : byName ? <span className="text-xs text-gray-500">(from the loan document)</span> : null}</label>
          ); })}</div>}
        </div>
        <Row lt={lt} testId="lr-cross-type" label="Crossing" field="crossType"><select aria-label="Crossing" value={lt.crossType ?? ""} onChange={(e) => set({ crossType: e.target.value || null })} className={inp}><option value="">Cross-default</option>{CROSS_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Row>
      </>)}
      {r.crossed.length > 0 && <p className="border-t border-gray-100 bg-warn-soft px-3 py-2 text-xs text-warn" data-testid="lr-cross-note">Crossed: a default on one of these loans is a default on the other{r.crossed.some((c) => c.type !== "default") ? ", and each property secures both" : ""}. Selling or refinancing one needs the lender&apos;s release.</p>}
      <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500"><span className="mr-1 rounded-full bg-primary-soft px-2 py-0.5 font-medium text-blue-900">From the loan agreement</span>read by Claude from the document, with its words. <span className="mx-1 rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-700">Entered by hand</span>typed here. The guarantor&apos;s covenants are held for reference; reminders come with workflow (1.3).</p>
    </section>
  );
}
