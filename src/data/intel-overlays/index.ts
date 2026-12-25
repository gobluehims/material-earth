import rawMaritime from "./maritime.json";
import rawPolicyHorizon from "./policy-horizon.json";
import rawSubstitutions from "./substitutions.json";
import rawHiddenChampions from "./hidden-champions.json";
import rawDominoEngine from "./domino-engine.json";
import rawGeologyGrades from "./geology-grades.json";
import rawOwnershipControls from "./ownership-controls.json";
import type { Source } from "../../types";
import type { DataStatus, Provenance } from "../supply-chains/schema";

export interface MaritimeChokepoint {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  secondaryLat?: number;
  secondaryLon?: number;
  region: string;
  corridorRole: string;
  keyCommodities: string[];
  metricDisplay: string;
  provenance: Provenance;
  linkedArcIds: string[];
}

export interface PhysicalHandlingProfile {
  id: string;
  technologyId: string;
  pathwayId: string;
  title: string;
  physicalForm: string;
  unNumber: string;
  hazardClass: string;
  airTransportRule: string;
  massRatioNote: string;
  handlingReality: string;
  provenance: Provenance;
}

export interface PolicyBenchmark {
  id: string;
  jurisdiction: string;
  shortLabel: string;
  title: string;
  thresholdPct: number;
  direction: "max" | "min";
  horizonYear: number;
  summary: string;
  provenance: Provenance;
}

export interface PipelineHorizonEntry {
  id: string;
  technologyId: string;
  stageId: string;
  stageOrder: number;
  segmentLabel: string;
  leaderCountry: string;
  actual2025Pct: number | null;
  actual2025Display: string;
  actualStatus: DataStatus;
  projectedPct: number | null;
  projectedDisplay: string;
  horizonLabel: string;
  projectedStatus: DataStatus;
  deltaNote: string;
  provenance: Provenance;
}

export type SubstitutionMaturity =
  | "commercial-scale"
  | "early-commercial"
  | "pilot-demonstration";

export const MATURITY_LABELS: Readonly<Record<SubstitutionMaturity, string>> = {
  "commercial-scale": "Commercial scale",
  "early-commercial": "Early commercial",
  "pilot-demonstration": "Pilot / demonstration",
};

export interface EngineeringSubstitution {
  id: string;
  technologyId: string;
  chokepointBypassed: string;
  baseline: string;
  alternative: string;
  maturity: SubstitutionMaturity;
  materialTradeOff: string;
  performanceTradeOff: string;
  keyMetricDisplay: string;
  provenance: Provenance;
}

export type HiddenChampionCategory =
  | "accidental-monopolist"
  | "single-asset-singularity"
  | "micro-monopoly"
  | "ex-china-challenger";

export const HIDDEN_CHAMPION_CATEGORY_LABELS: Readonly<
  Record<HiddenChampionCategory, string>
> = {
  "accidental-monopolist": "Accidental Monopolist",
  "single-asset-singularity": "Single-Asset Singularity",
  "micro-monopoly": "Fab / Cryo Micro-Monopoly",
  "ex-china-challenger": "Ex-China Challenger",
};

export type InvisibleBadgeId =
  | "pfas-exposed"
  | "process-ip-restricted"
  | "isotope-locked"
  | "byproduct-trapped"
  | "single-asset-machine"
  | "biological-vulnerability";

export interface HiddenChampion {
  id: string;
  company: string;
  hqCity: string;
  country: string;
  lat: number;
  lon: number;
  category: HiddenChampionCategory;
  publicIdentity: string;
  secretChokepoint: string;
  whyIrreplaceable: string;
  shareDisplay: string;
  affectedTechIds: string[];
  affectedStageIds: string[];
  vulnerabilityBadges: InvisibleBadgeId[];
  shockSummary: string;
  downstreamCascade: string[];
  provenance: Provenance;
}

export interface InvisibleChokepointBadge {
  id: InvisibleBadgeId;
  label: string;
  shortLabel: string;
  color: string;
  headline: string;
  summary: string;
  targets: Array<{
    technologyId: string;
    stageIds: string[];
  }>;
  provenance: Provenance;
}

export interface ByproductRipple {
  companionMaterial: string;
  companionalityDisplay: string;
  affectedTechIds: string[];
  mechanism: string;
  impactSeverity: "critical" | "high" | "moderate";
}

export interface ByproductCascadeModel {
  id: string;
  hostIndustry: string;
  hostSymbol: string;
  accent: string;
  hostShareSummary: string;
  methodologyNote: string;
  provenance: Provenance;
  ripples: ByproductRipple[];
}

export interface DualShockPreset {
  id: string;
  label: string;
  shortLabel: string;
  shockA: string;
  shockB: string;
  tagline: string;
}

export interface CrossTechCollision {
  id: string;
  sourceTechId: string;
  targetTechId: string;
  sharedResource: string;
  summary: string;
  provenance: Provenance;
}

export interface TtsSimulationParams {
  inventoryWeeks: number;
  hoardingMultiplier: number;
  substitutionEffectivenessPct: number;
  pipelineDelayYears: number;
}

export interface TtsPhaseDefinition {
  id: string;
  index: number;
  label: string;
  shortLabel: string;
  title: string;
  mechanism: string;
  academicBasis: string;
  provenance: Provenance;
}

export interface TtsFramework {
  firewallBanner: string;
  defaultParams: TtsSimulationParams;
  phases: TtsPhaseDefinition[];
}

export interface GradeSplitVariant {
  gradeLabel: string;
  geologyType: string;
  keyCountries: string[];
  endUses: string;
  bottleneckNote: string;
}

export interface GeologyParadox {
  id: string;
  materialId: string;
  title: string;
  headline: string;
  whyTonnageLies: string;
  misconceptionClarification: string;
  priceCrashNote: string;
  affectedTechIds: string[];
  focusPoint: { lat: number; lon: number; label: string };
  secondaryPoint: { lat: number; lon: number; label: string };
  grades: GradeSplitVariant[];
  provenance: Provenance;
}

export interface OwnershipEntry {
  id: string;
  asset: string;
  material: string;
  hostCountry: string;
  controllingEntity: string;
  ownerHomeCountry: string;
  primaryOfftakeCountry: string;
  lat: number;
  lon: number;
  flagVsOwnerGap: string;
  provenance: Provenance;
}

export interface ExportControlEvent {
  id: string;
  date: string;
  yearLabel: string;
  actor: string;
  category: "export-control" | "sanction-policy" | "price-crash" | "ip-control";
  title: string;
  materials: string[];
  impact: string;
  status: string;
  provenance: Provenance;
}

export interface PhysicalConstraintCard {
  id: string;
  title: string;
  metricDisplay: string;
  category: "time" | "refining" | "economics" | "trajectory" | "water" | "power";
  summary: string;
  provenance: Provenance;
}

interface OverlayDatasetBase {
  schemaVersion: "intel-overlay-v1";
  datasetRevision: string;
  reviewedAt: string;
  sources: Source[];
}

export const maritimeDataset = rawMaritime as unknown as OverlayDatasetBase & {
  chokepoints: MaritimeChokepoint[];
  handlingProfiles: PhysicalHandlingProfile[];
};

export const policyHorizonDataset =
  rawPolicyHorizon as unknown as OverlayDatasetBase & {
    policyBenchmarks: PolicyBenchmark[];
    pipelineHorizon: PipelineHorizonEntry[];
  };

export const substitutionsDataset =
  rawSubstitutions as unknown as OverlayDatasetBase & {
    substitutions: EngineeringSubstitution[];
  };

export const hiddenChampionsDataset =
  rawHiddenChampions as unknown as OverlayDatasetBase & {
    champions: HiddenChampion[];
  };

export const dominoEngineDataset =
  rawDominoEngine as unknown as OverlayDatasetBase & {
    invisibleBadges: InvisibleChokepointBadge[];
    byproductCascades: ByproductCascadeModel[];
    dualShockPresets: DualShockPreset[];
    crossTechCollisions: CrossTechCollision[];
    ttsFramework: TtsFramework;
  };

export const geologyGradesDataset =
  rawGeologyGrades as unknown as OverlayDatasetBase & {
    paradoxes: GeologyParadox[];
  };

export const ownershipControlsDataset =
  rawOwnershipControls as unknown as OverlayDatasetBase & {
    ownershipMatrix: OwnershipEntry[];
    controlTimeline: ExportControlEvent[];
    physicalConstraints: PhysicalConstraintCard[];
  };

export const INTEL_OVERLAY_REVISION = geologyGradesDataset.datasetRevision;
export const MARITIME_CHOKEPOINTS: readonly MaritimeChokepoint[] =
  maritimeDataset.chokepoints;
export const PHYSICAL_HANDLING_PROFILES: readonly PhysicalHandlingProfile[] =
  maritimeDataset.handlingProfiles;
export const POLICY_BENCHMARKS: readonly PolicyBenchmark[] =
  policyHorizonDataset.policyBenchmarks;
export const PIPELINE_HORIZON_ENTRIES: readonly PipelineHorizonEntry[] =
  policyHorizonDataset.pipelineHorizon;
export const ENGINEERING_SUBSTITUTIONS: readonly EngineeringSubstitution[] =
  substitutionsDataset.substitutions;
export const HIDDEN_CHAMPIONS: readonly HiddenChampion[] =
  hiddenChampionsDataset.champions;
export const INVISIBLE_BADGES: readonly InvisibleChokepointBadge[] =
  dominoEngineDataset.invisibleBadges;
export const BYPRODUCT_CASCADES: readonly ByproductCascadeModel[] =
  dominoEngineDataset.byproductCascades;
export const DUAL_SHOCK_PRESETS: readonly DualShockPreset[] =
  dominoEngineDataset.dualShockPresets;
export const CROSS_TECH_COLLISIONS: readonly CrossTechCollision[] =
  dominoEngineDataset.crossTechCollisions;
export const TTS_FRAMEWORK: TtsFramework = dominoEngineDataset.ttsFramework;
export const GEOLOGY_PARADOXES: readonly GeologyParadox[] =
  geologyGradesDataset.paradoxes;
export const OWNERSHIP_MATRIX: readonly OwnershipEntry[] =
  ownershipControlsDataset.ownershipMatrix;
export const EXPORT_CONTROL_TIMELINE: readonly ExportControlEvent[] =
  ownershipControlsDataset.controlTimeline;
export const PHYSICAL_CONSTRAINTS: readonly PhysicalConstraintCard[] =
  ownershipControlsDataset.physicalConstraints;

export const EU_CRMA_CEILING_PCT = 65;

export const allIntelOverlaySources: Source[] = Array.from(
  new Map(
    [
      ...maritimeDataset.sources,
      ...policyHorizonDataset.sources,
      ...substitutionsDataset.sources,
      ...hiddenChampionsDataset.sources,
      ...dominoEngineDataset.sources,
      ...geologyGradesDataset.sources,
      ...ownershipControlsDataset.sources,
    ].map((source) => [source.id, source]),
  ).values(),
);

export function chokepointsForArc(arcId: string): MaritimeChokepoint[] {
  return MARITIME_CHOKEPOINTS.filter((cp) => cp.linkedArcIds.includes(arcId));
}

export function handlingForTechnology(
  technologyId: string,
): PhysicalHandlingProfile[] {
  return PHYSICAL_HANDLING_PROFILES.filter(
    (p) => p.technologyId === technologyId,
  );
}

export function handlingForPathway(
  technologyId: string,
  pathwayId: string,
): PhysicalHandlingProfile | undefined {
  return PHYSICAL_HANDLING_PROFILES.find(
    (p) => p.technologyId === technologyId && p.pathwayId === pathwayId,
  );
}

export function substitutionsForTechnology(
  technologyId: string,
): EngineeringSubstitution[] {
  return ENGINEERING_SUBSTITUTIONS.filter(
    (s) => s.technologyId === technologyId,
  );
}

export function horizonForTechnology(
  technologyId: string,
): PipelineHorizonEntry[] {
  return PIPELINE_HORIZON_ENTRIES.filter(
    (h) => h.technologyId === technologyId,
  );
}

export function horizonForStage(
  technologyId: string,
  stageId: string,
): PipelineHorizonEntry[] {
  return PIPELINE_HORIZON_ENTRIES.filter(
    (h) => h.technologyId === technologyId && h.stageId === stageId,
  );
}

export function hiddenChampionById(id: string | null): HiddenChampion | undefined {
  if (!id) return undefined;
  return HIDDEN_CHAMPIONS.find((c) => c.id === id);
}

export function hiddenChampionsForTechnology(
  technologyId: string,
): HiddenChampion[] {
  return HIDDEN_CHAMPIONS.filter((c) =>
    c.affectedTechIds.includes(technologyId),
  );
}

export function badgesForStage(
  technologyId: string,
  stageId: string,
): InvisibleChokepointBadge[] {
  return INVISIBLE_BADGES.filter((badge) =>
    badge.targets.some(
      (t) => t.technologyId === technologyId && t.stageIds.includes(stageId),
    ),
  );
}

export function badgesForTechnology(
  technologyId: string,
): InvisibleChokepointBadge[] {
  return INVISIBLE_BADGES.filter((badge) =>
    badge.targets.some((t) => t.technologyId === technologyId),
  );
}

export function collisionsForTechnology(
  technologyId: string,
): CrossTechCollision[] {
  return CROSS_TECH_COLLISIONS.filter(
    (c) => c.sourceTechId === technologyId || c.targetTechId === technologyId,
  );
}
