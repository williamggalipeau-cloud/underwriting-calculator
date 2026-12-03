// 1.3.1 (sample data version 33): a workflow in use on each sample pipeline deal and each sample sale in
// progress, so Setup → Workflows, the workflow card and Home's Actions Needed can be tried without typing
// anything in. Each one is made by the functions the app itself calls (startRun, completeStep in
// lib/workflows.js), on the deals and sales as they are; how far along it is comes from the deal's or the
// sale's own stage. Nothing here carries a figure of its own.
import { allSales } from "@/lib/dispositions";
import { completeStep, currentStep, runFor, startRun, vote, workflowsOf } from "@/lib/workflows";
import { isSampleSale } from "@/lib/closingCalendar";

export const SAMPLE_WORKFLOW_BY = "baywise sample";
// The steps a deal or a sale at each stage has behind it. A deal at letter of intent waits on the IC's vote
// (step 9) and one under contract on the check of its locked memo (step 10); a sale under contract waits on
// the final approval (step 15). Approvals behind a stage are given in the sample's name.
export const DEAL_STEPS_DONE = { watching: 1, screening: 3, loi: 8, psa: 9 };
export const SALE_STEPS_DONE = { preparing: 2, marketing: 8, offers: 10, contract: 14 };
const isSampleRow = (r) => /^sample-pl-\d+$/.test(String(r?.id));

function withRun(w, workflowId, subject, stepsDone, todayISO) {
  if (runFor(w, subject)) return w; // only where it has none
  let next = startRun(w, workflowId, subject, { by: SAMPLE_WORKFLOW_BY, at: todayISO });
  const run = runFor(next, subject);
  if (!run) return w;
  for (let i = 0; i < stepsDone; i++) {
    const step = currentStep(runFor(next, subject));
    if (!step || step.kind === "check") break;
    next = step.kind === "approval" ? vote(next, run.id, { by: SAMPLE_WORKFLOW_BY, at: todayISO, ok: true, members: [] }) : completeStep(next, run.id, { by: SAMPLE_WORKFLOW_BY, at: todayISO });
  }
  return next;
}

// The subjects the sample workflows run on, from the firm's data as it is.
export function sampleWorkflowSubjects({ pipelineDeals = [], deals = [] } = {}) {
  const rows = pipelineDeals.filter((r) => isSampleRow(r) && DEAL_STEPS_DONE[r.stage] != null)
    .map((r) => ({ workflowId: "acquisitions", subject: { kind: "deal", id: r.id, name: r.name, fund: "" }, stepsDone: DEAL_STEPS_DONE[r.stage] }));
  const sales = allSales(deals).filter((x) => isSampleSale(x.sale) && SALE_STEPS_DONE[x.sale.stage] != null)
    .map((x) => ({ workflowId: "dispositions", subject: { kind: "sale", id: x.sale.id, name: x.asset, fund: x.fund ?? "" }, stepsDone: SALE_STEPS_DONE[x.sale.stage] }));
  return [...rows, ...sales];
}

export function withSampleWorkflows(workflows, { pipelineDeals = [], deals = [], todayISO = "" } = {}) {
  let w = workflowsOf(workflows);
  const before = w.runs.length;
  for (const s of sampleWorkflowSubjects({ pipelineDeals, deals })) w = withRun(w, s.workflowId, s.subject, s.stepsDone, todayISO);
  return w.runs.length === before ? workflows : w;
}
export const isSampleRun = (run) => run?.startedBy === SAMPLE_WORKFLOW_BY;
