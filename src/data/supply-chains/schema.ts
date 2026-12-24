import type { Source } from "../../types";

/**
 * Reusable multi-stage supply-chain schema for Material Earth.
 * Designed to scale across all 9 technology families (batteries, motors,
 * semiconductors, turbines, aerospace, optics, hydrogen, magnets, clocks)
 * while enforcing per-figure provenance (date, scope, status, verified primary URL).
 */

export type DataStatus =
  | "reported"
  | "estimated"
  | "announced"
  | "not-disclosed";

export type StageDepthLevel =
  | "dominant"
  | "major"
  | "active"
  | "emerging"
  | "minimal"
  | "absent";

export type FacilityOperationalState =
  | "operating"
  | "ramping"
  | "under-construction"
  | "announced"
  | "care-and-maintenance"
  | "paused";

export interface Provenance {
  sourceId: string;
  url: string;
  date: string;
  scope: string;
  status: DataStatus;
  locator: string;
  note?: string;
}

export interface VerifiedMetric {
  value: number | null;
  unit: string;
  display: string;
  provenance: Provenance;
}

export interface CountryStageShare {
  country: string;
  sharePct: number | null;
  volume?: {
    value: number;
    unit: string;
  };
  provenance: Provenance;
}

export interface StageSubsegment {
  id: string;
  label: string;
  chemistries: string[];
  materialId?: string;
  unitNote: string;
  globalTotal?: VerifiedMetric;
  countryShares: CountryStageShare[];
}

export interface ChemicalPathway {
  id: string;
  name: string;
  feedstock: string;
  intermediate?: string;
  refinedForm: string;
  formula: string;
  chemistries: string[];
  materialId?: string;
  summary: string;
  leaderMetric: VerifiedMetric;
  countryShares: CountryStageShare[];
}

export interface SupplyChainStage {
  id: string;
  order: number;
  shortName: string;
  name: string;
  accent: string;
  tagline: string;
  summary: string;
  variantFocus: Record<string, string>;
  bottleneckMetric: VerifiedMetric;
  variantMetrics?: Record<string, VerifiedMetric>;
  subsegments: StageSubsegment[];
  chemicalPathways?: ChemicalPathway[];
  sourceIds: string[];
}

export interface SupplyChainFacility {
  id: string;
  company: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  stageId: string;
  secondaryStageIds?: string[];
  chemistries: string[];
  productForm: string;
  facilityState: FacilityOperationalState;
  capacity: VerifiedMetric;
  notes: string;
}

export interface StageTransferArc {
  id: string;
  fromLabel: string;
  fromCountry: string;
  fromLat: number;
  fromLon: number;
  toLabel: string;
  toCountry: string;
  toLat: number;
  toLon: number;
  fromStageId: string;
  toStageId: string;
  chemistries: string[];
  materialForm: string;
  kind: "documented" | "corridor";
  provenance: Provenance;
}

export interface CountryStageDepth {
  stageId: string;
  level: StageDepthLevel;
  metric: VerifiedMetric;
  role: string;
}

export interface CountryValueChainProfile {
  country: string;
  furthestStageOrder: number;
  furthestStageLabel: string;
  summary: string;
  stages: CountryStageDepth[];
}

export interface SupplyChainVariantMeta {
  id: string;
  label: string;
  name: string;
  formula: string;
  marketShare: VerifiedMetric;
  concentrationLabel?: string;
  concentrationMetric: VerifiedMetric;
  summary: string;
}

export interface TechnologySupplyChain {
  schemaVersion: "supply-chain-v1";
  datasetRevision: string;
  technologyId: string;
  title: string;
  subtitle: string;
  reviewedAt: string;
  variants: SupplyChainVariantMeta[];
  stages: SupplyChainStage[];
  facilities: SupplyChainFacility[];
  arcs: StageTransferArc[];
  countryDepth: CountryValueChainProfile[];
  sources: Source[];
  methodologyNotes: string[];
}
