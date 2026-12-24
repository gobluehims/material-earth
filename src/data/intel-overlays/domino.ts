import {
  allAtlasArcs,
  allAtlasFacilities,
  COUNTRY_CENTROIDS,
  resolveStressTestInput,
  TECHNOLOGY_META_BY_ID,
  type AtlasArc,
  type AtlasFacility,
  type StressTestAffectedStage,
  type StressTestResult,
} from "../supply-chains/atlas";
import {
  BYPRODUCT_CASCADES,
  HIDDEN_CHAMPIONS,
  hiddenChampionById,
  TTS_FRAMEWORK,
  type ByproductCascadeModel,
  type HiddenChampion,
  type TtsSimulationParams,
} from "./index";

export interface SingleCompanyShockResult {
  champion: HiddenChampion;
  affectedTechLabels: string[];
  downstreamFacilities: AtlasFacility[];
  downstreamArcs: AtlasArc[];
  countryRoles: StressTestResult["countryRoles"];
  focusCenter: [number, number];
}

export function runSingleCompanyShock(
  championId: string,
): SingleCompanyShockResult | null {
  const champion = hiddenChampionById(championId);
  if (!champion) return null;

  const techSet = new Set(champion.affectedTechIds);
  const stageSet = new Set(champion.affectedStageIds);
  const allFacs = allAtlasFacilities();
  const allArcs = allAtlasArcs();

  const downstreamFacilities = allFacs.filter(
    (f) =>
      techSet.has(f.technologyId) &&
      (stageSet.has(f.stageId) || f.stageOrder >= 3),
  );
  const downstreamArcs = allArcs.filter((a) => techSet.has(a.technologyId));

  const countryRoles: StressTestResult["countryRoles"] = new Map();
  countryRoles.set(champion.country, {
    role: "disrupted",
    facilityCount: 1,
    label: `Single-Company Chokepoint: ${champion.company} (${champion.hqCity})`,
  });
  for (const fac of downstreamFacilities) {
    if (fac.country === champion.country || countryRoles.has(fac.country))
      continue;
    countryRoles.set(fac.country, {
      role: "alternative-pipeline",
      facilityCount: downstreamFacilities.filter(
        (x) => x.country === fac.country,
      ).length,
      label: `Downstream exposed hub (${champion.company} cascade)`,
    });
  }

  return {
    champion,
    affectedTechLabels: champion.affectedTechIds.map(
      (id) => TECHNOLOGY_META_BY_ID[id]?.shortLabel ?? id,
    ),
    downstreamFacilities,
    downstreamArcs,
    countryRoles,
    focusCenter: [champion.lon, champion.lat],
  };
}

export interface CompoundDualShockResult {
  shockAId: string;
  shockBId: string;
  resultA: StressTestResult;
  resultB: StressTestResult;
  combinedAffectedTechIds: string[];
  combinedAffectedStages: StressTestAffectedStage[];
  overlappingStages: Array<{
    key: string;
    technologyId: string;
    techShortLabel: string;
    techAccent: string;
    defaultVariantId: string;
    stageId: string;
    stageOrder: number;
    stageShortName: string;
    exposureA: StressTestAffectedStage;
    exposureB: StressTestAffectedStage;
    combinedSharePct: number | null;
  }>;
  /** Ex-country alternatives that existed under Shock A OR Shock B alone, but vanish under the dual shock */
  vanishedBackups: AtlasFacility[];
  survivingOperating: AtlasFacility[];
  survivingPipeline: AtlasFacility[];
  survivingStalled: AtlasFacility[];
  combinedInCountryFacilities: AtlasFacility[];
  combinedAffectedArcs: AtlasArc[];
  countryRoles: StressTestResult["countryRoles"];
  focusCenter: [number, number];
}

export function runCompoundDualShock(
  shockAId: string,
  shockBId: string,
): CompoundDualShockResult | null {
  const resultA = resolveStressTestInput(shockAId);
  const resultB = resolveStressTestInput(shockBId);
  if (!resultA || !resultB) return null;

  const mapA = new Map(resultA.affectedStages.map((s) => [s.key, s]));
  const mapB = new Map(resultB.affectedStages.map((s) => [s.key, s]));

  const overlappingStages: CompoundDualShockResult["overlappingStages"] = [];
  const combinedStageMap = new Map<string, StressTestAffectedStage>();

  for (const sA of resultA.affectedStages) {
    combinedStageMap.set(sA.key, sA);
    const sB = mapB.get(sA.key);
    if (sB) {
      const sumPct =
        sA.sharePct !== null && sB.sharePct !== null
          ? Math.min(100, Math.round((sA.sharePct + sB.sharePct) * 10) / 10)
          : sA.sharePct ?? sB.sharePct;
      overlappingStages.push({
        key: sA.key,
        technologyId: sA.technologyId,
        techShortLabel: sA.techShortLabel,
        techAccent: sA.techAccent,
        defaultVariantId: sA.defaultVariantId,
        stageId: sA.stageId,
        stageOrder: sA.stageOrder,
        stageShortName: sA.stageShortName,
        exposureA: sA,
        exposureB: sB,
        combinedSharePct: sumPct,
      });
    }
  }
  for (const sB of resultB.affectedStages) {
    if (!combinedStageMap.has(sB.key)) {
      combinedStageMap.set(sB.key, sB);
    } else {
      const existing = combinedStageMap.get(sB.key)!;
      if ((sB.sharePct ?? -1) > (existing.sharePct ?? -1)) {
        combinedStageMap.set(sB.key, sB);
      }
    }
  }

  overlappingStages.sort(
    (a, b) => (b.combinedSharePct ?? -1) - (a.combinedSharePct ?? -1),
  );

  const combinedAffectedStages = [...combinedStageMap.values()].sort((a, b) => {
    const aOv = mapA.has(a.key) && mapB.has(a.key) ? 1 : 0;
    const bOv = mapA.has(b.key) && mapB.has(b.key) ? 1 : 0;
    if (bOv !== aOv) return bOv - aOv;
    return (b.sharePct ?? -1) - (a.sharePct ?? -1);
  });

  const combinedAffectedTechIds = [
    ...new Set(combinedAffectedStages.map((s) => s.technologyId)),
  ];

  const inAKeys = new Set(resultA.inCountryFacilities.map((f) => f.atlasKey));
  const inBKeys = new Set(resultB.inCountryFacilities.map((f) => f.atlasKey));
  const combinedInCountryMap = new Map<string, AtlasFacility>();
  for (const f of [
    ...resultA.inCountryFacilities,
    ...resultB.inCountryFacilities,
  ]) {
    combinedInCountryMap.set(f.atlasKey, f);
  }
  const combinedInCountryFacilities = [...combinedInCountryMap.values()];

  // Vanished backups: facilities that were operating/pipeline alternatives under A alone
  // but sit inside Shock B's disrupted country (or vice versa!)
  const vanishedMap = new Map<string, AtlasFacility>();
  for (const f of [
    ...resultA.exCountryAlternatives.operating,
    ...resultA.exCountryAlternatives.pipeline,
  ]) {
    if (inBKeys.has(f.atlasKey)) vanishedMap.set(f.atlasKey, f);
  }
  for (const f of [
    ...resultB.exCountryAlternatives.operating,
    ...resultB.exCountryAlternatives.pipeline,
  ]) {
    if (inAKeys.has(f.atlasKey)) vanishedMap.set(f.atlasKey, f);
  }
  const vanishedBackups = [...vanishedMap.values()];

  const disruptedKeys = new Set(combinedInCountryMap.keys());
  const dedupSurviving = (list: AtlasFacility[]) => {
    const m = new Map<string, AtlasFacility>();
    for (const f of list) {
      if (!disruptedKeys.has(f.atlasKey)) m.set(f.atlasKey, f);
    }
    return [...m.values()];
  };

  const survivingOperating = dedupSurviving([
    ...resultA.exCountryAlternatives.operating,
    ...resultB.exCountryAlternatives.operating,
  ]);
  const survivingPipeline = dedupSurviving([
    ...resultA.exCountryAlternatives.pipeline,
    ...resultB.exCountryAlternatives.pipeline,
  ]);
  const survivingStalled = dedupSurviving([
    ...resultA.exCountryAlternatives.stalled,
    ...resultB.exCountryAlternatives.stalled,
  ]);

  const arcMap = new Map<string, AtlasArc>();
  for (const a of [...resultA.affectedArcs, ...resultB.affectedArcs]) {
    arcMap.set(`${a.technologyId}:${a.id}`, a);
  }
  const combinedAffectedArcs = [...arcMap.values()];

  const countryRoles: StressTestResult["countryRoles"] = new Map();
  for (const [country, info] of resultA.countryRoles) {
    if (info.role === "disrupted") {
      countryRoles.set(country, {
        ...info,
        label: `Shock A disrupted (${resultA.country})`,
      });
    }
  }
  for (const [country, info] of resultB.countryRoles) {
    if (info.role === "disrupted") {
      const already = countryRoles.has(country);
      countryRoles.set(country, {
        role: "disrupted",
        facilityCount:
          (countryRoles.get(country)?.facilityCount ?? 0) + info.facilityCount,
        label: already
          ? `Dual-Shock overlap (${resultA.country} + ${resultB.country})`
          : `Shock B disrupted (${resultB.country})`,
      });
    }
  }
  for (const fac of survivingOperating) {
    if (countryRoles.get(fac.country)?.role === "disrupted") continue;
    const prev = countryRoles.get(fac.country);
    countryRoles.set(fac.country, {
      role: "alternative-operating",
      facilityCount: (prev?.facilityCount ?? 0) + 1,
      label: `Surviving ex-${resultA.country}/${resultB.country} operating hub`,
    });
  }
  for (const fac of survivingPipeline) {
    if (countryRoles.has(fac.country)) continue;
    countryRoles.set(fac.country, {
      role: "alternative-pipeline",
      facilityCount: survivingPipeline.filter((p) => p.country === fac.country)
        .length,
      label: `Surviving ramping/planned backup`,
    });
  }

  const cA = COUNTRY_CENTROIDS[resultA.country] ?? [104.2, 35.8];
  const cB = COUNTRY_CENTROIDS[resultB.country] ?? [51.2, 25.3];
  const focusCenter: [number, number] = [
    (cA[0] + cB[0]) / 2,
    (cA[1] + cB[1]) / 2,
  ];

  return {
    shockAId,
    shockBId,
    resultA,
    resultB,
    combinedAffectedTechIds,
    combinedAffectedStages,
    overlappingStages,
    vanishedBackups,
    survivingOperating,
    survivingPipeline,
    survivingStalled,
    combinedInCountryFacilities,
    combinedAffectedArcs,
    countryRoles,
    focusCenter,
  };
}

export interface ByproductCascadeTrace {
  model: ByproductCascadeModel;
  hostDropPct: number;
  affectedTechIds: string[];
  affectedFacilities: AtlasFacility[];
  /** Explicit Scenario Simulation readout separated from empirical host share */
  isSimulation: true;
  simulatedCompanionShortfallNote: string;
}

export function traceByproductCascade(
  hostId: string,
  hostDropPct = 25,
): ByproductCascadeTrace | null {
  const model = BYPRODUCT_CASCADES.find((c) => c.id === hostId);
  if (!model) return null;
  const clampedDrop = Math.max(5, Math.min(80, hostDropPct));
  const affectedTechIds = [
    ...new Set(model.ripples.flatMap((r) => r.affectedTechIds)),
  ];
  const techSet = new Set(affectedTechIds);
  const affectedFacilities = allAtlasFacilities().filter(
    (f) => techSet.has(f.technologyId) && f.stageOrder <= 4,
  );
  return {
    model,
    hostDropPct: clampedDrop,
    affectedTechIds,
    affectedFacilities,
    isSimulation: true,
    simulatedCompanionShortfallNote: `SCENARIO SIMULATION: A −${clampedDrop}% drop in ${model.hostIndustry} throughput reduces host-bound companion output proportionally across ${model.ripples.map((r) => r.companionMaterial).join(" & ")} because companion metals cannot economically scale standalone (Nassar et al. 2015 / Maslin et al. 2022).`,
  };
}

export interface TtsSimulationReadout {
  isSimulation: true;
  phase: (typeof TTS_FRAMEWORK.phases)[number];
  params: TtsSimulationParams;
  effectiveInventoryWeeks: number;
  simulatedSupplyFulfillmentPct: number;
  simulatedLineStopRiskLabel: "Buffered" | "Line-Stop Cliff" | "Tight / Hoarding" | "Partial Recovery";
  pipelineFrictionNote: string;
  phaseCurve: Array<{
    phaseId: string;
    shortLabel: string;
    fulfillmentPct: number;
  }>;
}

/**
 * Deterministic, user-parameterized Time-to-Survive (TTS) scenario curve.
 * Strictly badged SCENARIO SIMULATION — never presented as empirical measurement.
 */
export function simulateTimeToSurvive(
  input: {
    peakSharePct: number;
    exOperatingCount: number;
    exPipelineCount: number;
    stalledCount: number;
    isSingleCompanyMonopoly?: boolean;
  },
  phaseIndex: number,
  params: TtsSimulationParams = TTS_FRAMEWORK.defaultParams,
): TtsSimulationReadout {
  const peak = Math.max(10, Math.min(100, input.peakSharePct || 75));
  const invWeeks = Math.max(1, Math.min(26, params.inventoryWeeks));
  const hoard = Math.max(1.0, Math.min(2.0, params.hoardingMultiplier));
  const subEff = Math.max(0, Math.min(60, params.substitutionEffectivenessPct));
  const pipeDelay = Math.max(0.5, Math.min(4.0, params.pipelineDelayYears));

  // Effective weeks of safety stock shrink under panic double-ordering/hoarding
  const effectiveInventoryWeeks = Math.round((invWeeks / hoard) * 10) / 10;

  // Phase 0 (Day 1 - Week 6): inventory & maritime transit cushion
  const p0Drop = Math.min(peak * 0.35, Math.max(4, ((12 - effectiveInventoryWeeks) / 12) * peak * 0.45));
  const p0 = Math.round(Math.max(15, 100 - p0Drop));

  // Phase 1 (Month 3 Cliff): Leontief bottleneck hits full exposed share once buffer runs out
  const bufferCredit = effectiveInventoryWeeks >= 12 ? 12 : effectiveInventoryWeeks >= 8 ? 5 : 0;
  const monopolyPenalty = input.isSingleCompanyMonopoly ? 12 : 0;
  const p1 = Math.round(Math.max(5, Math.min(95, 100 - peak + bufferCredit - monopolyPenalty)));

  // Phase 2 (Year 1 Hoarding & Substitution): hoarding deepens effective gap while partial substitution kicks in
  const effectiveGap = peak * (1 + (hoard - 1) * 0.35) * (1 - subEff / 100);
  const p2 = Math.round(Math.max(8, Math.min(96, 100 - effectiveGap)));

  // Phase 3 (Year 3-5 Pipeline Ramp vs. Stalled Reality): ex-country pipeline eases gap, penalized by stalled plants & delay
  const altRatio =
    input.exOperatingCount + input.exPipelineCount > 0
      ? input.exPipelineCount /
        Math.max(1, input.exOperatingCount + input.exPipelineCount + input.stalledCount * 2)
      : 0;
  const delayAttenuation = Math.max(0.25, 1 - (pipeDelay - 0.5) * 0.2);
  const pipelineRecovery = Math.min(peak * 0.72, (subEff * 0.75 + altRatio * 55) * delayAttenuation);
  const p3 = Math.round(Math.max(p2, Math.min(98, 100 - Math.max(0, peak - pipelineRecovery))));

  const curveValues = [p0, p1, p2, p3];
  const clampedIdx = Math.max(0, Math.min(3, phaseIndex));
  const activeVal = curveValues[clampedIdx];
  const riskLabel: TtsSimulationReadout["simulatedLineStopRiskLabel"] =
    clampedIdx === 0
      ? activeVal >= 75
        ? "Buffered"
        : "Tight / Hoarding"
      : activeVal < 40
        ? "Line-Stop Cliff"
        : activeVal < 75
          ? "Tight / Hoarding"
          : "Partial Recovery";

  const phase = TTS_FRAMEWORK.phases[clampedIdx];
  const pipelineFrictionNote =
    input.stalledCount > 0
      ? `Model discounts Year 3–5 ramp for ${input.stalledCount} documented stalled/care-and-maintenance Western plant(s) and a ${pipeDelay.toFixed(1)}× permitting/commissioning friction factor.`
      : `Model applies a ${pipeDelay.toFixed(1)}× permitting/commissioning friction factor to ${input.exPipelineCount} documented ex-country pipeline project(s).`;

  return {
    isSimulation: true,
    phase,
    params,
    effectiveInventoryWeeks,
    simulatedSupplyFulfillmentPct: activeVal,
    simulatedLineStopRiskLabel: riskLabel,
    pipelineFrictionNote,
    phaseCurve: TTS_FRAMEWORK.phases.map((ph, idx) => ({
      phaseId: ph.id,
      shortLabel: ph.shortLabel,
      fulfillmentPct: curveValues[idx],
    })),
  };
}

export function hiddenChampionStats() {
  const byCategory: Record<string, number> = {};
  for (const hc of HIDDEN_CHAMPIONS) {
    byCategory[hc.category] = (byCategory[hc.category] ?? 0) + 1;
  }
  return {
    total: HIDDEN_CHAMPIONS.length,
    byCategory,
  };
}
