// 1.2.9: every issued report and every run of a saved custom report, as one
// list (user, 12/1: "7. yes": issued quarterly reports and each run of a saved
// custom report are listed in the Library, like the IC memos). A report is
// kept on its portfolio (terms.reports); this lists them and makes no copy.
import { quarterLabel } from "@/lib/valuations";

export const REPORT_KINDS = { performance: "Performance Report", risk: "Risk Report", custom: "Custom Report" };

// funds: { [portfolio name]: terms }. Newest first.
export function reportFiles(funds = {}, { fund = "" } = {}) {
  const rows = [];
  for (const [name, terms] of Object.entries(funds ?? {})) {
    if (fund && name !== fund) continue;
    const rp = terms?.reports ?? {};
    for (const x of rp.issued ?? []) {
      const qEnd = x.report?.qEnd ?? "";
      rows.push({
        id: `${name}:${x.id}`, kind: "performance", title: REPORT_KINDS.performance, name: x.assetId ? x.assetName || x.report?.asset?.name || "Asset" : name, portfolio: name,
        period: x.report?.quarterLabel ?? x.quarter ?? "", v: x.v, date: String(x.at ?? "").slice(0, 10), by: x.by || "",
        target: { fund: name, kind: "performance", qEnd, assetId: x.assetId ?? "" },
      });
    }
    for (const x of rp.riskIssued ?? []) {
      rows.push({
        id: `${name}:${x.id}`, kind: "risk", title: REPORT_KINDS.risk, name, portfolio: name, period: x.asOf ? quarterLabel(x.asOf) : "", v: x.v, date: String(x.at ?? "").slice(0, 10), by: x.by || "",
        target: { fund: name, kind: "risk", qEnd: x.asOf ?? "", assetId: "" },
      });
    }
    for (const x of rp.customRuns ?? []) {
      rows.push({
        id: `${name}:${x.id}`, kind: "custom", title: x.name || REPORT_KINDS.custom, name, portfolio: name, period: x.result?.periodLabel ?? "", v: x.v ?? 1, date: String(x.at ?? "").slice(0, 10), by: x.by || "",
        target: { fund: name, kind: "custom", qEnd: x.result?.to ?? "", assetId: "", runId: x.id },
      });
    }
  }
  return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title) || a.name.localeCompare(b.name)));
}
