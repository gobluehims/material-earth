import rawBatteries from "./batteries.json";
import rawMotors from "./motors.json";
import rawSemiconductors from "./semiconductors.json";
import rawTurbines from "./turbines.json";
import rawAerospace from "./aerospace.json";
import rawOptics from "./optics.json";
import rawHydrogen from "./hydrogen.json";
import rawMagnets from "./magnets.json";
import rawClocks from "./clocks.json";
import rawAiDatacenters from "./ai-datacenters.json";
import rawRobotics from "./robotics.json";
import rawQuantum from "./quantum.json";
import rawSolar from "./solar.json";
import rawNuclear from "./nuclear.json";
import rawFertilizersPharma from "./fertilizers-pharma.json";
import type { Source } from "../../types";
import type {
  ChemicalPathway,
  CountryStageShare,
  CountryValueChainProfile,
  DataStatus,
  FacilityOperationalState,
  Provenance,
  StageDepthLevel,
  StageSubsegment,
  StageTransferArc,
  SupplyChainFacility,
  SupplyChainStage,
  TechnologySupplyChain,
} from "./schema";

export type * from "./schema";

export const batteriesSupplyChain =
  rawBatteries as unknown as TechnologySupplyChain;
export const motorsSupplyChain = rawMotors as unknown as TechnologySupplyChain;
export const semiconductorsSupplyChain =
  rawSemiconductors as unknown as TechnologySupplyChain;
export const turbinesSupplyChain =
  rawTurbines as unknown as TechnologySupplyChain;
export const aerospaceSupplyChain =
  rawAerospace as unknown as TechnologySupplyChain;
export const opticsSupplyChain = rawOptics as unknown as TechnologySupplyChain;
export const hydrogenSupplyChain =
  rawHydrogen as unknown as TechnologySupplyChain;
export const magnetsSupplyChain =
  rawMagnets as unknown as TechnologySupplyChain;
export const clocksSupplyChain = rawClocks as unknown as TechnologySupplyChain;
export const aiDatacentersSupplyChain =
  rawAiDatacenters as unknown as TechnologySupplyChain;
export const roboticsSupplyChain =
  rawRobotics as unknown as TechnologySupplyChain;
export const quantumSupplyChain =
  rawQuantum as unknown as TechnologySupplyChain;
export const solarSupplyChain = rawSolar as unknown as TechnologySupplyChain;
export const nuclearSupplyChain =
  rawNuclear as unknown as TechnologySupplyChain;
export const fertilizersPharmaSupplyChain =
  rawFertilizersPharma as unknown as TechnologySupplyChain;

/**
 * Registry of multi-stage supply-chain datasets covering all 15 Material Earth
 * technology families on the shared supply-chain-v1 schema.
 */
export const supplyChains: readonly TechnologySupplyChain[] = [
  batteriesSupplyChain,
  motorsSupplyChain,
  semiconductorsSupplyChain,
  turbinesSupplyChain,
  aerospaceSupplyChain,
  opticsSupplyChain,
  hydrogenSupplyChain,
  magnetsSupplyChain,
  clocksSupplyChain,
  aiDatacentersSupplyChain,
  roboticsSupplyChain,
  quantumSupplyChain,
  solarSupplyChain,
  nuclearSupplyChain,
  fertilizersPharmaSupplyChain,
];

export const supplyChainsByTechnology: Readonly<
  Record<string, TechnologySupplyChain>
> = Object.fromEntries(
  supplyChains.map((chain) => [chain.technologyId, chain]),
);

export const allSupplyChainSources: Source[] = Array.from(
  new Map(
    supplyChains
      .flatMap((chain) => chain.sources)
      .map((source) => [source.id, source]),
  ).values(),
);

export const EU_27_COUNTRIES: readonly string[] = [
  "Austria",
  "Belgium",
  "Bulgaria",
  "Croatia",
  "Cyprus",
  "Czechia",
  "Denmark",
  "Estonia",
  "Finland",
  "France",
  "Germany",
  "Greece",
  "Hungary",
  "Ireland",
  "Italy",
  "Latvia",
  "Lithuania",
  "Luxembourg",
  "Malta",
  "Netherlands",
  "Poland",
  "Portugal",
  "Romania",
  "Slovakia",
  "Slovenia",
  "Spain",
  "Sweden",
];

const SOVEREIGN_ALIASES: Readonly<Record<string, string>> = {
  "Viet Nam": "Vietnam",
  "Lao PDR": "Laos",
};

const NON_SOVEREIGN_BLOCS: Readonly<Record<string, readonly string[]>> = {
  "European Union": EU_27_COUNTRIES,
  Europe: EU_27_COUNTRIES,
  "European Union & United Kingdom": [...EU_27_COUNTRIES, "United Kingdom"],
  "South Korea & Japan": ["South Korea", "Japan"],
  "Asia (China, Japan, South Korea)": ["China", "Japan", "South Korea"],
  "Southern Africa (South Africa & Zimbabwe)": ["South Africa", "Zimbabwe"],
};

export function isAggregateCountry(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.startsWith("rest of") ||
    lower.startsWith("other ") ||
    lower.includes("& rest of world") ||
    lower === "united states & europe" ||
    lower === "united states & european union"
  );
}

export const DEPTH_LEVEL_RANK: Readonly<Record<StageDepthLevel, number>> = {
  dominant: 5,
  major: 4,
  active: 3,
  emerging: 2,
  minimal: 1,
  absent: 0,
};

export const DEPTH_LEVEL_LABELS: Readonly<Record<StageDepthLevel, string>> = {
  dominant: "Dominant",
  major: "Major",
  active: "Active",
  emerging: "Emerging",
  minimal: "Minimal",
  absent: "Absent / not reported",
};

export const STATUS_LABELS: Readonly<Record<DataStatus, string>> = {
  reported: "Reported",
  estimated: "Estimated",
  announced: "Announced",
  "not-disclosed": "Not disclosed",
};

export const FACILITY_STATE_LABELS: Readonly<
  Record<FacilityOperationalState, string>
> = {
  operating: "Operating",
  ramping: "Ramping",
  "under-construction": "Under construction",
  announced: "Announced",
  "care-and-maintenance": "Care & maintenance",
  paused: "Paused",
};

export function supplyChainForTechnology(
  techId: string,
): TechnologySupplyChain | undefined {
  return supplyChainsByTechnology[techId];
}

export function stageById(
  chain: TechnologySupplyChain,
  stageId: string,
): SupplyChainStage {
  return (
    chain.stages.find((stage) => stage.id === stageId) ?? chain.stages[0]
  );
}

export function matchesChemistry(
  chemistries: readonly string[],
  selectedChem: string,
): boolean {
  if (!selectedChem || selectedChem === "all") return true;
  return chemistries.includes(selectedChem);
}

export function subsegmentsForStage(
  stage: SupplyChainStage,
  selectedChem = "all",
): StageSubsegment[] {
  return stage.subsegments.filter((sub) =>
    matchesChemistry(sub.chemistries, selectedChem),
  );
}

export function pathwaysForStage(
  stage: SupplyChainStage,
  selectedChem = "all",
): ChemicalPathway[] {
  return (stage.chemicalPathways ?? []).filter((pathway) =>
    matchesChemistry(pathway.chemistries, selectedChem),
  );
}

export function facilitiesForStage(
  chain: TechnologySupplyChain,
  stageId: string | "all",
  selectedChem = "all",
): SupplyChainFacility[] {
  return chain.facilities.filter((facility) => {
    const stageMatch =
      stageId === "all" ||
      facility.stageId === stageId ||
      (facility.secondaryStageIds?.includes(stageId) ?? false);
    return stageMatch && matchesChemistry(facility.chemistries, selectedChem);
  });
}

export function arcsForStage(
  chain: TechnologySupplyChain,
  stageId: string | "all",
  selectedChem = "all",
): StageTransferArc[] {
  return chain.arcs.filter((arc) => {
    const stageMatch =
      stageId === "all" ||
      arc.fromStageId === stageId ||
      arc.toStageId === stageId;
    return stageMatch && matchesChemistry(arc.chemistries, selectedChem);
  });
}

export function facilityCountByStage(
  chain: TechnologySupplyChain,
  selectedChem = "all",
): Record<string, number> {
  return Object.fromEntries(
    chain.stages.map((stage) => [
      stage.id,
      facilitiesForStage(chain, stage.id, selectedChem).length,
    ]),
  );
}

export function countryDepthProfile(
  chain: TechnologySupplyChain,
  countryName: string,
): CountryValueChainProfile | undefined {
  const lower = countryName.trim().toLowerCase();
  return chain.countryDepth.find(
    (entry) => entry.country.toLowerCase() === lower,
  );
}

export interface GlobeCountryScore {
  country: string;
  sharePct: number;
  display: string;
  subsegmentLabel: string;
  isBloc: boolean;
  blocName?: string;
  provenance: Provenance;
}

/**
 * Computes per-country shading intensity (0..100) for the active stage & design variant.
 * Sovereign countries map directly; explicit blocs ("European Union", etc.) expand to
 * member polygons tagged `isBloc: true`. Unscoped catch-alls ("Rest of Asia", "Rest of world")
 * are never extrapolated onto individual country polygons.
 */
export function stageCountryScores(
  chain: TechnologySupplyChain,
  stageId: string,
  selectedChem = "all",
  subsegmentId?: string | null,
): Map<string, GlobeCountryScore> {
  const stage = stageById(chain, stageId);
  const subs = subsegmentsForStage(stage, selectedChem);
  const targetSubs = subsegmentId
    ? subs.filter((s) => s.id === subsegmentId)
    : subs;
  const activeSubs = targetSubs.length ? targetSubs : subs;

  const scores = new Map<string, GlobeCountryScore>();

  const applyScore = (
    geoCountry: string,
    share: CountryStageShare,
    subLabel: string,
    isBloc: boolean,
    blocName?: string,
  ) => {
    if (share.sharePct === null || share.sharePct <= 0) return;
    const normalizedGeo = SOVEREIGN_ALIASES[geoCountry] ?? geoCountry;
    const existing = scores.get(normalizedGeo);
    if (existing) {
      if (!existing.isBloc && isBloc) return;
      if (existing.isBloc === isBloc && existing.sharePct >= share.sharePct)
        return;
    }
    const volStr = share.volume
      ? ` (${share.volume.value.toLocaleString("en-US")} ${share.volume.unit})`
      : "";
    scores.set(normalizedGeo, {
      country: normalizedGeo,
      sharePct: share.sharePct,
      display: `${share.sharePct}%${volStr}`,
      subsegmentLabel: subLabel,
      isBloc,
      blocName,
      provenance: share.provenance,
    });
  };

  for (const sub of activeSubs) {
    for (const share of sub.countryShares) {
      if (isAggregateCountry(share.country)) continue;
      const blocMembers = NON_SOVEREIGN_BLOCS[share.country];
      if (blocMembers) {
        for (const member of blocMembers) {
          applyScore(member, share, sub.label, true, share.country);
        }
      } else {
        applyScore(share.country, share, sub.label, false);
      }
    }
  }

  return scores;
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function supplyChainExportCsv(chain: TechnologySupplyChain): string {
  const header = [
    "record_type",
    "stage_id",
    "stage_name",
    "subsegment_or_pathway",
    "chemistries",
    "country_or_entity",
    "metric_or_share",
    "unit",
    "facility_state",
    "date",
    "status",
    "scope",
    "locator",
    "source_id",
    "primary_url",
  ];
  const rows: (string | number | null | undefined)[][] = [header];

  for (const stage of chain.stages) {
    for (const sub of stage.subsegments) {
      for (const share of sub.countryShares) {
        rows.push([
          "stage_country_share",
          stage.id,
          stage.name,
          sub.label,
          sub.chemistries.join("|"),
          share.country,
          share.sharePct,
          share.volume ? `% (${share.volume.value} ${share.volume.unit})` : "%",
          "",
          share.provenance.date,
          share.provenance.status,
          share.provenance.scope,
          share.provenance.locator,
          share.provenance.sourceId,
          share.provenance.url,
        ]);
      }
    }
    for (const pathway of stage.chemicalPathways ?? []) {
      rows.push([
        "chemical_pathway",
        stage.id,
        stage.name,
        `${pathway.name} (${pathway.formula})`,
        pathway.chemistries.join("|"),
        pathway.feedstock + " -> " + pathway.refinedForm,
        pathway.leaderMetric.display,
        pathway.leaderMetric.unit,
        "",
        pathway.leaderMetric.provenance.date,
        pathway.leaderMetric.provenance.status,
        pathway.leaderMetric.provenance.scope,
        pathway.leaderMetric.provenance.locator,
        pathway.leaderMetric.provenance.sourceId,
        pathway.leaderMetric.provenance.url,
      ]);
    }
  }

  for (const facility of chain.facilities) {
    const stage = stageById(chain, facility.stageId);
    rows.push([
      "facility",
      facility.stageId,
      stage.name,
      facility.productForm,
      facility.chemistries.join("|"),
      `${facility.company} — ${facility.name} (${facility.city}, ${facility.country})`,
      facility.capacity.display,
      facility.capacity.unit,
      facility.facilityState,
      facility.capacity.provenance.date,
      facility.capacity.provenance.status,
      facility.capacity.provenance.scope,
      facility.capacity.provenance.locator,
      facility.capacity.provenance.sourceId,
      facility.capacity.provenance.url,
    ]);
  }

  for (const profile of chain.countryDepth) {
    for (const cell of profile.stages) {
      const stage = stageById(chain, cell.stageId);
      rows.push([
        "country_depth",
        cell.stageId,
        stage.name,
        `Furthest: ${profile.furthestStageLabel} (${cell.level})`,
        chain.variants.map((v) => v.id).join("|"),
        profile.country,
        cell.metric.display,
        cell.metric.unit,
        cell.role,
        cell.metric.provenance.date,
        cell.metric.provenance.status,
        cell.metric.provenance.scope,
        cell.metric.provenance.locator,
        cell.metric.provenance.sourceId,
        cell.metric.provenance.url,
      ]);
    }
  }

  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export function supplyChainExportJson(chain: TechnologySupplyChain): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schemaVersion: chain.schemaVersion,
      datasetRevision: chain.datasetRevision,
      technologyId: chain.technologyId,
      title: chain.title,
      reviewedAt: chain.reviewedAt,
      variants: chain.variants,
      stages: chain.stages,
      facilities: chain.facilities,
      arcs: chain.arcs,
      countryDepth: chain.countryDepth,
      sources: chain.sources,
      methodologyNotes: chain.methodologyNotes,
    },
    null,
    2,
  );
}
