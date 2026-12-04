// Return Stress Testing: applies the risk-factor sliders to a deal's inputs.
import { getEffectiveRate } from "@/lib/calculations";

// 1.3.3.3 (the user, 12/3: "the IRR doesn't change regardless of what risk factor adjustment I make"): why Interest
// Rate Rise may move nothing. A rate cap is on SOFR: the borrower pays the lower of SOFR and the strike, plus the
// spread (the strike is kept all-in, strike plus spread, so the two are the same sum). When SOFR in the plan is
// already at the strike, a rise never reaches the borrower, and a swap fixes the rate outright. The page says so
// under the factor. Worked out from the model's own rate for each year of the hold, so it cannot disagree with it.
const pct2 = (v) => `${(Math.round(v * 100) / 100).toFixed(2)}%`;
export function rateRiseNote(inputs) {
  if (!inputs?.floatingRate) return null;
  const kind = inputs.hedgingType === "cap" && Number(inputs.capStrikeRatePct) > 0 ? "cap" : inputs.hedgingType === "swap" && Number(inputs.swapFixedRatePct) > 0 ? "swap" : null;
  if (!kind) return null;
  const hold = Math.max(1, Math.round(Number(inputs.holdPeriodYears) || 1));
  const years = Array.from({ length: hold }, (_, i) => i + 1);
  const up = { ...inputs, spreadPct: (Number(inputs.spreadPct) || 0) + 1 };
  const open = years.filter((y) => getEffectiveRate(up, y) - getEffectiveRate(inputs, y) > 1e-9); // years a rise reaches the borrower
  const spread = Number(inputs.spreadPct) || 0;
  const what = kind === "cap"
    ? `This loan has a rate cap at ${pct2(Number(inputs.capStrikeRatePct) - spread)} SOFR (${pct2(Number(inputs.capStrikeRatePct))} with the ${pct2(spread)} spread)`
    : `This loan is swapped to a fixed ${pct2(Number(inputs.swapFixedRatePct))}`;
  if (open.length === hold) return null; // the hedge never binds: nothing to explain
  const text = open.length === 0
    ? `${what}. ${kind === "cap" ? "SOFR in the plan is already at or above the cap in every year" : "The swap runs through the hold"}, so a rise in rates does not change the return.`
    : `${what}. A rise in rates changes the return only in year${open.length === 1 ? "" : "s"} ${open.join(", ")}${kind === "cap" ? ", up to the cap" : ", after the swap ends"}.`;
  return { kind, full: open.length === 0, openYears: open, text };
}
export function applyStress(inputs, factors) {
  const stressed = { ...inputs };

  // ── Vacancy increase ──────────────────────────────────────────────────────
  if ((inputs.units ?? []).length > 0) {
    // 1.2.12 (user, 12/1: "yes, fix in 1.2.12"): an asset with a rent roll takes its vacancy from each unit's own
    // lease, renewal and downtime settings, so the asset-level figures below never reached its result and the slider
    // did nothing. The points are now extra vacancy on gross revenue each year ("Added to base vacancy rate"),
    // applied in the rent-roll path of lib/calculations.js. The asset-level figures are left as they are.
    stressed.stressVacancyPct = (Number(inputs.stressVacancyPct) || 0) + factors.vacancyDelta;
  } else {
    // No rent roll: the asset-level vacancy, with renewals and downtime worsened to match.
    // 1.3.3.5 (bug hunt): a better-than-plan draw cannot take vacancy below 0%, renewals above 100% or downtime below 0.
    stressed.vacancyPct = Math.max(0, (inputs.vacancyPct ?? 0) + factors.vacancyDelta);
    stressed.renewalProbabilityPct = Math.min(100, Math.max(
      0,
      (inputs.renewalProbabilityPct ?? 60) - factors.vacancyDelta * 2
    ));
    stressed.downtimeBetweenLeases = Math.max(0,
      (inputs.downtimeBetweenLeases ?? 2) + factors.vacancyDelta * 0.15);
  }

  // ── Rent escalation reduction ─────────────────────────────────────────────
  // Market rent growth; it can go below zero (rents falling) when the cut is
  // larger than the base growth (user, 11/23: cuts above 5% allowed). Rent
  // bumps written into existing leases are unchanged.
  stressed.annualRentEscalationPct = (inputs.annualRentEscalationPct ?? 3) - factors.rentEscDelta;

  // ── Interest rate rise (bps → %) ─────────────────────────────────────────
  const rateDeltaPct = factors.rateDelta / 100;
  if (inputs.floatingRate) {
    stressed.spreadPct = (inputs.spreadPct ?? 0) + rateDeltaPct;
  } else {
    stressed.interestRatePct = (inputs.interestRatePct ?? 0) + rateDeltaPct;
  }

  // ── Operating expense overrun ─────────────────────────────────────────────
  const opexMult = 1 + factors.opexDelta / 100;
  stressed.realEstateTaxPSF = (inputs.realEstateTaxPSF ?? 0) * opexMult;
  stressed.insurancePSF = (inputs.insurancePSF ?? 0) * opexMult;
  stressed.utilitiesPSF = (inputs.utilitiesPSF ?? 0) * opexMult;
  stressed.maintenancePSF = (inputs.maintenancePSF ?? 0) * opexMult;
  stressed.janitorialPSF = (inputs.janitorialPSF ?? 0) * opexMult;
  stressed.managementFeePct = (inputs.managementFeePct ?? 0) * opexMult;
  stressed.capitalReservesPSF = (inputs.capitalReservesPSF ?? 0) * opexMult;
  stressed.leasingFeesPSF = (inputs.leasingFeesPSF ?? 0) * opexMult;

  // ── Direct-NOI deals: rent-roll levers don't drive NOI, so apply the
  // vacancy shock as a % cut to NOI and the escalation cut to NOI growth.
  // (Opex overrun has no rent-roll expenses to act on in this mode.)
  if (inputs.noiOverrideEnabled) {
    stressed.noiYear1 = (inputs.noiYear1 ?? 0) * (1 - factors.vacancyDelta / 100);
    stressed.noiGrowthPct = (inputs.noiGrowthPct ?? 0) - factors.rentEscDelta;
  }
  stressed.capexBudget = (inputs.capexBudget ?? 0) * (1 + factors.constructionDelta / 100);

  // ── Exit cap rate expansion ───────────────────────────────────────────────
  // 1.3.3.5: a better-than-plan draw cannot take the exit cap to 0% or below (the sale value has no meaning there).
  stressed.exitCapRatePct = factors.exitCapDelta < 0 ? Math.max(Math.min(0.5, inputs.exitCapRatePct ?? 0), (inputs.exitCapRatePct ?? 0) + factors.exitCapDelta) : (inputs.exitCapRatePct ?? 0) + factors.exitCapDelta;

  // ── Construction / TI overrun ─────────────────────────────────────────────
  const conMult = 1 + factors.constructionDelta / 100;
  if (inputs.constructionCosts) {
    const cc = { ...inputs.constructionCosts };
    const psf_keys = [
      "demolition", "partitionWalls", "electrical", "plumbing", "hvac",
      "flooring", "painting", "lighting", "doorsHardware", "overheadDoors",
      "landscaping", "roofing", "signage", "miscConstruction",
    ];
    psf_keys.forEach((k) => { if (cc[k] != null) cc[k] *= conMult; });
    stressed.constructionCosts = cc;
  }
  stressed.tiPerSFNew = (inputs.tiPerSFNew ?? 0) * conMult;
  stressed.tiPerSFRenewal = (inputs.tiPerSFRenewal ?? 0) * conMult;

  // 1.3.3.5 (bug hunt): a unit of the rent roll can carry its own expenses and TI per SF, which the model reads
  // before the asset's. The two sliders moved only the asset's figures, so on an asset with a rent roll "Operating
  // expenses" and "Construction / TI" changed nothing (the same fault as the vacancy slider fixed in 1.2.12).
  if ((inputs.units ?? []).length > 0 && (opexMult !== 1 || conMult !== 1)) {
    const times = (u, keys, m) => { for (const k of keys) if (u[k] != null && u[k] !== "") u[k] = Number(u[k]) * m; };
    stressed.units = inputs.units.map((unit) => {
      const u = { ...unit };
      times(u, ["realEstateTaxPSF", "insurancePSF", "utilitiesPSF", "maintenancePSF", "janitorialPSF"], opexMult);
      times(u, ["tiNewPSF", "tiRenewalPSF"], conMult);
      return u;
    });
  }

  return stressed;
}
