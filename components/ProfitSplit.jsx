"use client";
// 1.2.18 (user, 12/1): where an asset's profit comes from over the business
// plan: income after loan payments, the sale above what was paid, and the loan
// paid down. The three add to the total profit (lib/saleShare.js).
import { useMemo } from "react";
import { profitSplit } from "@/lib/saleShare";
import { money } from "@/lib/format";

const COLORS = { income: "#1D4ED8", sale: "#0F2A43", paydown: "#98A2B3" };

export default function ProfitSplit({ inputs, testId = "profit-split", className = "" }) {
  const p = useMemo(() => { try { return profitSplit(inputs); } catch { return null; } }, [inputs]);
  if (!p || !isFinite(p.total) || Math.abs(p.total) < 1) return null;
  const bar = p.total > 0 && p.parts.every((x) => x.amount >= 0);
  return (
    <div className={className} data-testid={testId}>
      <h4 className="text-sm font-semibold text-gray-900">Where the profit comes from</h4>
      <p className="text-xs text-gray-500">Over the business plan. The three parts add to the asset&apos;s total profit.</p>
      {bar && (
        <div className="mt-2 flex h-3 overflow-hidden rounded-full" aria-hidden="true">
          {p.parts.map((x) => <span key={x.id} style={{ width: `${x.pct}%`, background: COLORS[x.id] }} />)}
        </div>
      )}
      {/* 1.3.2 (the consistency walk): a small table that is not cards sits in a box that scrolls on its own, so a long
          name can never push the page wider than a phone. "overflow-auto", not "overflow-x-auto": the latter gives a table a
          wide minimum on a phone (app/globals.css), which is for big tables. */}
      <div className="overflow-auto"><table className="mt-2 w-full text-xs tabular-nums">
        <thead className="text-gray-500"><tr><th className="text-left font-medium">Over the hold</th><th className="text-right font-medium">Profit</th><th className="text-right font-medium">Share</th></tr></thead>
        <tbody>
          {p.parts.map((x) => (
            <tr key={x.id} className="border-t border-gray-100" data-testid={`profit-${x.id}`}>
              <td className="py-1 pr-2"><span className="mr-1.5 inline-block h-2 w-2 rounded-sm" style={{ background: COLORS[x.id] }} aria-hidden="true" />{x.label}</td>
              <td className="py-1 text-right">{money(Math.round(x.amount))}</td>
              <td className="py-1 text-right">{isFinite(x.pct) ? `${x.pct.toFixed(0)}%` : "-"}</td>
            </tr>
          ))}
          <tr className="border-t border-gray-200 font-semibold text-gray-900" data-testid="profit-total"><td className="py-1">Total profit</td><td className="py-1 text-right">{money(Math.round(p.total))}</td><td className="py-1 text-right">100%</td></tr>
        </tbody>
      </table></div>
    </div>
  );
}
