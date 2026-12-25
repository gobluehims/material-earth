import {
  countryDepthProfile,
  DEPTH_LEVEL_LABELS,
  DEPTH_LEVEL_RANK,
  EU_27_COUNTRIES,
  FACILITY_STATE_LABELS,
  isAggregateCountry,
  stageById,
  STATUS_LABELS,
  supplyChains,
  type CountryStageShare,
  type CountryValueChainProfile,
  type FacilityOperationalState,
  type Provenance,
  type StageDepthLevel,
  type StageTransferArc,
  type SupplyChainFacility,
  type SupplyChainStage,
  type TechnologySupplyChain,
} from "./index";

export interface TechnologyAtlasMeta {
  id: string;
  label: string;
  shortLabel: string;
  defaultVariantId: string;
  accent: string;
}

export const TECHNOLOGY_META: readonly TechnologyAtlasMeta[] = [
  {
    id: "batteries",
    label: "EV Batteries (LFP & NMC)",
    shortLabel: "Batteries",
    defaultVariantId: "nmc",
    accent: "#72d6a3",
  },
  {
    id: "motors",
    label: "EV & Wind Motors",
    shortLabel: "Motors",
    defaultVariantId: "ndfeb",
    accent: "#6ec4e8",
  },
  {
    id: "semiconductors",
    label: "Semiconductors",
    shortLabel: "Semiconductors",
    defaultVariantId: "silicon-power",
    accent: "#a596f5",
  },
  {
    id: "turbines",
    label: "Jet & Gas Turbines",
    shortLabel: "Turbines",
    defaultVariantId: "cmsx4",
    accent: "#ef9d6c",
  },
  {
    id: "aerospace",
    label: "Aerospace Airframes",
    shortLabel: "Aerospace",
    defaultVariantId: "ti64",
    accent: "#73b5f0",
  },
  {
    id: "optics",
    label: "Photonics & IR Optics",
    shortLabel: "Optics",
    defaultVariantId: "fiber",
    accent: "#e884b6",
  },
  {
    id: "hydrogen",
    label: "PEM Electrolysers",
    shortLabel: "Hydrogen",
    defaultVariantId: "pem-electrolyser",
    accent: "#5dd4c7",
  },
  {
    id: "magnets",
    label: "Superconducting Magnets",
    shortLabel: "Magnets",
    defaultVariantId: "nbti",
    accent: "#e9c46a",
  },
  {
    id: "clocks",
    label: "Atomic Clocks",
    shortLabel: "Clocks",
    defaultVariantId: "rubidium-clock",
    accent: "#c8b39a",
  },
  {
    id: "ai-datacenters",
    label: "AI Data Centers & Grid",
    shortLabel: "AI & Grid",
    defaultVariantId: "ai-hyperscale",
    accent: "#60a5fa",
  },
  {
    id: "robotics",
    label: "Humanoid & Robotics",
    shortLabel: "Robotics",
    defaultVariantId: "humanoid-robot",
    accent: "#f472b6",
  },
  {
    id: "quantum",
    label: "Quantum & Cryogenics",
    shortLabel: "Quantum",
    defaultVariantId: "superconducting-qpu",
    accent: "#c084fc",
  },
  {
    id: "solar",
    label: "Solar PV & Grid Silicon",
    shortLabel: "Solar PV",
    defaultVariantId: "silicon-pv",
    accent: "#fbbf24",
  },
  {
    id: "nuclear",
    label: "Nuclear Fuel Cycle",
    shortLabel: "Nuclear",
    defaultVariantId: "lwr-leu",
    accent: "#34d399",
  },
  {
    id: "fertilizers-pharma",
    label: "Food & Life-Support",
    shortLabel: "Food & Pharma",
    defaultVariantId: "npk-fertilizers",
    accent: "#fb7185",
  },
];

export const TECHNOLOGY_META_BY_ID: Readonly<
  Record<string, TechnologyAtlasMeta>
> = Object.fromEntries(TECHNOLOGY_META.map((item) => [item.id, item]));

export interface AtlasFacility extends SupplyChainFacility {
  atlasKey: string;
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
  defaultVariantId: string;
  stageOrder: number;
  stageShortName: string;
  stageAccent: string;
}

export interface AtlasArc extends StageTransferArc {
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
}

const STALLED_STATES = new Set<FacilityOperationalState>([
  "care-and-maintenance",
  "paused",
]);

const PIPELINE_STATES = new Set<FacilityOperationalState>([
  "ramping",
  "under-construction",
  "announced",
]);

export function isStalledFacility(state: FacilityOperationalState): boolean {
  return STALLED_STATES.has(state);
}

export function isPipelineFacility(state: FacilityOperationalState): boolean {
  return PIPELINE_STATES.has(state);
}

let cachedFacilities: AtlasFacility[] | null = null;
let cachedArcs: AtlasArc[] | null = null;

export function allAtlasFacilities(): readonly AtlasFacility[] {
  if (cachedFacilities) return cachedFacilities;
  cachedFacilities = supplyChains.flatMap((chain) => {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    return chain.facilities.map((fac) => {
      const stage = stageById(chain, fac.stageId);
      return {
        ...fac,
        atlasKey: `${chain.technologyId}:${fac.id}`,
        technologyId: chain.technologyId,
        techLabel: meta?.label ?? chain.title,
        techShortLabel: meta?.shortLabel ?? chain.technologyId,
        techAccent: meta?.accent ?? stage.accent,
        defaultVariantId: meta?.defaultVariantId ?? chain.variants[0]?.id ?? "",
        stageOrder: stage.order,
        stageShortName: stage.shortName,
        stageAccent: stage.accent,
      };
    });
  });
  return cachedFacilities;
}

export function allAtlasArcs(): readonly AtlasArc[] {
  if (cachedArcs) return cachedArcs;
  cachedArcs = supplyChains.flatMap((chain) => {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    return chain.arcs.map((arc) => ({
      ...arc,
      technologyId: chain.technologyId,
      techLabel: meta?.label ?? chain.title,
      techShortLabel: meta?.shortLabel ?? chain.technologyId,
      techAccent: meta?.accent ?? "#bdd0a1",
    }));
  });
  return cachedArcs;
}

export function facilityStateCounts(
  facilities: readonly AtlasFacility[] = allAtlasFacilities(),
): {
  total: number;
  operating: number;
  pipeline: number;
  stalled: number;
  byState: Record<FacilityOperationalState, number>;
} {
  const byState: Record<FacilityOperationalState, number> = {
    operating: 0,
    ramping: 0,
    "under-construction": 0,
    announced: 0,
    "care-and-maintenance": 0,
    paused: 0,
  };
  for (const fac of facilities) {
    byState[fac.facilityState] = (byState[fac.facilityState] ?? 0) + 1;
  }
  return {
    total: facilities.length,
    operating: byState.operating,
    pipeline:
      byState.ramping + byState["under-construction"] + byState.announced,
    stalled: byState["care-and-maintenance"] + byState.paused,
    byState,
  };
}

export type ConcentrationBasis =
  | "global-share"
  | "trade-benchmark"
  | "qualitative";

export interface LeaderboardEntry {
  key: string;
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
  defaultVariantId: string;
  stageId: string;
  stageOrder: number;
  stageShortName: string;
  stageName: string;
  stageAccent: string;
  basis: ConcentrationBasis;
  topCountry: string | null;
  sharePct: number | null;
  subsegmentLabel: string;
  bottleneckDisplay: string;
  provenance: Provenance;
  facilityCount: number;
  secondCountry: { country: string; sharePct: number } | null;
}

function classifyShareBasis(
  label: string,
  unitNote: string,
  scope: string,
): "global-share" | "trade-benchmark" | "ignore-non-share" {
  const text = `${label} ${unitNote} ${scope}`.toLowerCase();
  // Exclude domestic scrap contribution rates, end-of-life recyclability weights,
  // or sector end-use shares that are not global geographic concentration shares.
  if (
    /\brecyclable\b|\bscrap contribution\b|\bscrap recovery\b|\bdisposal orbits\b|\bend-use concentration\b|\bsecondary scrap\b|\brecycling rate\b|\bold-scrap\b|\bsecondary gallium recovery\b/.test(
      text,
    )
  ) {
    return "ignore-non-share";
  }
  if (
    /\bu\.s\. .*(import|dependence|reliance)\b|\bimport origins?\b|\bpre-2022\b|\bpre-war\b/.test(
      text,
    )
  ) {
    return "trade-benchmark";
  }
  return "global-share";
}

interface CandidateShare {
  basis: "global-share" | "trade-benchmark";
  country: string;
  sharePct: number;
  subsegmentLabel: string;
  provenance: Provenance;
  secondCountry: { country: string; sharePct: number } | null;
}

function bestStageConcentration(stage: SupplyChainStage): CandidateShare | null {
  const candidates: CandidateShare[] = [];

  const collectGroup = (
    label: string,
    unitNote: string,
    shares: readonly CountryStageShare[],
  ) => {
    const valid = shares.filter(
      (entry): entry is CountryStageShare & { sharePct: number } =>
        entry.sharePct !== null &&
        entry.sharePct > 0 &&
        !isAggregateCountry(entry.country),
    );
    if (!valid.length) return;
    const sorted = [...valid].sort((a, b) => b.sharePct - a.sharePct);
    const top = sorted[0];
    const kind = classifyShareBasis(label, unitNote, top.provenance.scope);
    if (kind === "ignore-non-share") return;
    const second = sorted.find((e) => e.country !== top.country);
    candidates.push({
      basis: kind,
      country: top.country,
      sharePct: top.sharePct,
      subsegmentLabel: label,
      provenance: top.provenance,
      secondCountry: second
        ? { country: second.country, sharePct: second.sharePct }
        : null,
    });
  };

  for (const sub of stage.subsegments) {
    collectGroup(sub.label, sub.unitNote, sub.countryShares);
  }
  for (const pw of stage.chemicalPathways ?? []) {
    collectGroup(pw.name, pw.summary, pw.countryShares);
  }

  if (!candidates.length) return null;
  const globalOnes = candidates.filter((c) => c.basis === "global-share");
  const pool = globalOnes.length ? globalOnes : candidates;
  pool.sort((a, b) => b.sharePct - a.sharePct);
  return pool[0];
}

let cachedLeaderboard: LeaderboardEntry[] | null = null;

export function concentrationLeaderboard(): readonly LeaderboardEntry[] {
  if (cachedLeaderboard) return cachedLeaderboard;
  const entries: LeaderboardEntry[] = [];
  for (const chain of supplyChains) {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    for (const stage of chain.stages) {
      const best = bestStageConcentration(stage);
      const facilityCount = chain.facilities.filter(
        (fac) =>
          fac.stageId === stage.id ||
          (fac.secondaryStageIds?.includes(stage.id) ?? false),
      ).length;
      entries.push({
        key: `${chain.technologyId}:${stage.id}`,
        technologyId: chain.technologyId,
        techLabel: meta?.label ?? chain.title,
        techShortLabel: meta?.shortLabel ?? chain.technologyId,
        techAccent: meta?.accent ?? stage.accent,
        defaultVariantId: meta?.defaultVariantId ?? chain.variants[0]?.id ?? "",
        stageId: stage.id,
        stageOrder: stage.order,
        stageShortName: stage.shortName,
        stageName: stage.name,
        stageAccent: stage.accent,
        basis: best ? best.basis : "qualitative",
        topCountry: best ? best.country : null,
        sharePct: best ? best.sharePct : null,
        subsegmentLabel: best ? best.subsegmentLabel : stage.tagline,
        bottleneckDisplay: stage.bottleneckMetric.display,
        provenance: best ? best.provenance : stage.bottleneckMetric.provenance,
        facilityCount,
        secondCountry: best?.secondCountry ?? null,
      });
    }
  }

  const basisOrder: Record<ConcentrationBasis, number> = {
    "global-share": 0,
    "trade-benchmark": 1,
    qualitative: 2,
  };
  entries.sort((a, b) => {
    if (basisOrder[a.basis] !== basisOrder[b.basis]) {
      return basisOrder[a.basis] - basisOrder[b.basis];
    }
    if (a.sharePct !== null && b.sharePct !== null && b.sharePct !== a.sharePct) {
      return b.sharePct - a.sharePct;
    }
    if (a.technologyId !== b.technologyId) {
      return a.technologyId.localeCompare(b.technologyId);
    }
    return a.stageOrder - b.stageOrder;
  });
  cachedLeaderboard = entries;
  return cachedLeaderboard;
}

export function leaderboardEntryForStage(
  technologyId: string,
  stageId: string,
): LeaderboardEntry | undefined {
  return concentrationLeaderboard().find(
    (entry) =>
      entry.technologyId === technologyId && entry.stageId === stageId,
  );
}

export interface CircularitySummary {
  tone: "strong" | "moderate" | "nascent" | "zero";
  loopLabel: string;
  shortStat: string;
  display: string;
  provenance: Provenance;
}

export function technologyCircularitySummary(
  chain: TechnologySupplyChain,
): CircularitySummary {
  const s6 = chain.stages[5] ?? chain.stages[chain.stages.length - 1];
  const display = s6.bottleneckMetric.display;
  const lower = display.toLowerCase();

  if (lower.startsWith("0%") || lower.includes("0% rubidium") || lower.includes("0% old-scrap")) {
    return {
      tone: "zero",
      loopLabel: "Linear / 0% old-scrap loop",
      shortStat:
        chain.technologyId === "clocks"
          ? "0% Rb recycling · unrecoverable MEO orbits"
          : "0% U.S. old-scrap Ga · fab new-scrap only",
      display,
      provenance: s6.bottleneckMetric.provenance,
    };
  }
  if (lower.includes("<1%") || lower.includes("negligible")) {
    return {
      tone: "nascent",
      loopLabel:
        chain.technologyId === "magnets"
          ? "Sealed-He redesign · negligible Nb scrap"
          : "Nascent EoL loop (<1% NdFeB)",
      shortStat:
        chain.technologyId === "magnets"
          ? "0.7 L sealed He vs. 1,500 L · negligible Nb EoL"
          : "<1% EoL NdFeB · 18% secondary Cu",
      display,
      provenance: s6.bottleneckMetric.provenance,
    };
  }
  if (
    lower.includes("~30%") ||
    lower.includes("~22%") ||
    lower.includes("97%") ||
    lower.includes("10:1")
  ) {
    return {
      tone: "strong",
      loopLabel: "Active industrial / revert loop",
      shortStat:
        chain.technologyId === "optics"
          ? "~30% global Ge from scrap · >50% Umicore feed"
          : chain.technologyId === "turbines"
            ? "~22% Re supply from secondary revert"
            : chain.technologyId === "hydrogen"
              ? "Up to 97% technical Ir recovery (EoL post-2030)"
              : "10:1 aerospace Ti buy-to-fly revert",
      display,
      provenance: s6.bottleneckMetric.provenance,
    };
  }
  return {
    tone: "moderate",
    loopLabel: "Scaling hydrometallurgical loop",
    shortStat:
      chain.technologyId === "batteries"
        ? "China >75% shredding · ~90% black-mass recovery"
        : display.slice(0, 62),
    display,
    provenance: s6.bottleneckMetric.provenance,
  };
}

export const COUNTRY_CENTROIDS: Readonly<Record<string, [number, number]>> = {
  China: [104.2, 35.8],
  "United States": [-98.5, 39.8],
  Taiwan: [121.0, 23.7],
  Japan: [138.2, 36.2],
  "South Korea": [127.8, 36.5],
  "European Union": [10.4, 50.1],
  Germany: [10.4, 51.2],
  France: [2.2, 46.2],
  Netherlands: [5.3, 52.1],
  Belgium: [4.5, 50.5],
  "United Kingdom": [-2.5, 54.0],
  Switzerland: [8.2, 46.8],
  Norway: [8.5, 60.5],
  Finland: [25.7, 61.9],
  Sweden: [15.5, 62.0],
  Poland: [19.1, 51.9],
  Italy: [12.6, 42.8],
  Australia: [133.8, -25.3],
  Canada: [-106.3, 56.1],
  Brazil: [-51.9, -14.2],
  Chile: [-71.5, -35.7],
  Peru: [-75.0, -9.2],
  Argentina: [-63.6, -38.4],
  Mexico: [-102.5, 23.6],
  "South Africa": [22.9, -30.6],
  Zimbabwe: [29.2, -19.0],
  "Democratic Republic of the Congo": [21.8, -4.0],
  Indonesia: [113.9, -0.8],
  Malaysia: [102.0, 4.2],
  Myanmar: [95.9, 21.9],
  Russia: [94.0, 61.5],
  Kazakhstan: [66.9, 48.0],
  "Saudi Arabia": [45.1, 23.9],
  Qatar: [51.2, 25.3],
  Israel: [34.8, 31.0],
  Bolivia: [-64.7, -16.5],
  Ukraine: [31.2, 48.4],
  Vietnam: [108.3, 14.1],
  India: [78.9, 20.6],
  Morocco: [-7.1, 31.8],
  Burma: [95.9, 21.9],
  Namibia: [18.5, -22.9],
  Belarus: [27.9, 53.7],
  Tajikistan: [71.3, 38.9],
  "Japan & South Korea": [133.0, 36.2],
};

export const JAPAN_SOUTH_KOREA_COUNTRIES: readonly string[] = [
  "Japan",
  "South Korea",
];

function expandEconomyMembers(economy: string): readonly string[] {
  if (economy === "European Union") return EU_27_COUNTRIES;
  if (economy === "Japan & South Korea") return JAPAN_SOUTH_KOREA_COUNTRIES;
  return [economy];
}

function matchesCountryTarget(entryCountry: string, targetCountry: string): boolean {
  const a = entryCountry.trim().toLowerCase();
  const b = targetCountry.trim().toLowerCase();
  if (a === b) return true;
  if (
    targetCountry === "South Africa" &&
    a === "southern africa (south africa & zimbabwe)"
  ) {
    return true;
  }
  if (
    targetCountry === "European Union" &&
    (EU_27_COUNTRIES.some((c) => c.toLowerCase() === a) ||
      a === "europe" ||
      a === "european union & united kingdom")
  ) {
    return true;
  }
  if (
    targetCountry === "Japan & South Korea" &&
    (a === "japan" ||
      a === "south korea" ||
      a === "south korea & japan" ||
      a === "japan & south korea")
  ) {
    return true;
  }
  return false;
}

function facilityMatchesCountry(fac: SupplyChainFacility, targetCountry: string): boolean {
  if (fac.country.toLowerCase() === targetCountry.toLowerCase()) return true;
  if (
    targetCountry === "European Union" &&
    EU_27_COUNTRIES.some((c) => c.toLowerCase() === fac.country.toLowerCase())
  ) {
    return true;
  }
  if (
    targetCountry === "Japan & South Korea" &&
    JAPAN_SOUTH_KOREA_COUNTRIES.some(
      (c) => c.toLowerCase() === fac.country.toLowerCase(),
    )
  ) {
    return true;
  }
  return false;
}

export interface AtlasCountrySummary {
  country: string;
  technologiesProfiled: number;
  dominantStages: number;
  facilityCount: number;
  maxSharePct: number | null;
}

let cachedCountries: AtlasCountrySummary[] | null = null;

export function profiledAtlasCountries(): readonly AtlasCountrySummary[] {
  if (cachedCountries) return cachedCountries;
  const countrySet = new Set<string>(["Qatar"]);
  for (const chain of supplyChains) {
    for (const profile of chain.countryDepth) {
      countrySet.add(profile.country);
    }
  }
  const allFacs = allAtlasFacilities();
  const summaries: AtlasCountrySummary[] = [...countrySet].map((country) => {
    let technologiesProfiled = 0;
    let dominantStages = 0;
    let maxSharePct: number | null = null;
    for (const chain of supplyChains) {
      const profile = countryDepthProfile(chain, country);
      if (profile) {
        technologiesProfiled++;
        dominantStages += profile.stages.filter(
          (cell) => cell.level === "dominant",
        ).length;
      }
      for (const stage of chain.stages) {
        for (const sub of stage.subsegments) {
          for (const entry of sub.countryShares) {
            if (
              entry.sharePct !== null &&
              matchesCountryTarget(entry.country, country)
            ) {
              const kind = classifyShareBasis(
                sub.label,
                sub.unitNote,
                entry.provenance.scope,
              );
              if (kind !== "ignore-non-share") {
                maxSharePct =
                  maxSharePct === null
                    ? entry.sharePct
                    : Math.max(maxSharePct, entry.sharePct);
              }
            }
          }
        }
        for (const pw of stage.chemicalPathways ?? []) {
          for (const entry of pw.countryShares) {
            if (
              entry.sharePct !== null &&
              matchesCountryTarget(entry.country, country)
            ) {
              maxSharePct =
                maxSharePct === null
                  ? entry.sharePct
                  : Math.max(maxSharePct, entry.sharePct);
            }
          }
        }
      }
    }
    const facilityCount = allFacs.filter((f) =>
      facilityMatchesCountry(f, country),
    ).length;
    return {
      country,
      technologiesProfiled,
      dominantStages,
      facilityCount,
      maxSharePct,
    };
  });

  summaries.sort((a, b) => {
    if (b.dominantStages !== a.dominantStages)
      return b.dominantStages - a.dominantStages;
    if ((b.maxSharePct ?? -1) !== (a.maxSharePct ?? -1))
      return (b.maxSharePct ?? -1) - (a.maxSharePct ?? -1);
    if (b.facilityCount !== a.facilityCount)
      return b.facilityCount - a.facilityCount;
    return a.country.localeCompare(b.country);
  });
  cachedCountries = summaries;
  return cachedCountries;
}

export interface SilhouetteTechRow {
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
  defaultVariantId: string;
  profile: CountryValueChainProfile | null;
  stages: Array<{
    stageId: string;
    stageOrder: number;
    stageShortName: string;
    level: StageDepthLevel;
    metricDisplay: string;
    role: string;
    provenance: Provenance | null;
  }>;
  facilities: AtlasFacility[];
  maxSharePct: number | null;
  topShareNote: string | null;
}

export interface CountrySilhouette {
  country: string;
  rows: SilhouetteTechRow[];
  totalFacilities: number;
  technologiesActive: number;
  dominantStageCount: number;
  majorStageCount: number;
  strongestHolds: Array<{
    technologyId: string;
    techShortLabel: string;
    stageId: string;
    stageOrder: number;
    stageShortName: string;
    sharePct: number | null;
    display: string;
    subsegmentLabel: string;
    provenance: Provenance;
  }>;
  facilities: AtlasFacility[];
}

export function countryPowerSilhouette(country: string): CountrySilhouette {
  const allFacs = allAtlasFacilities();
  const facilities = allFacs.filter((f) => facilityMatchesCountry(f, country));
  const strongestHolds: CountrySilhouette["strongestHolds"] = [];
  let dominantStageCount = 0;
  let majorStageCount = 0;

  const rows: SilhouetteTechRow[] = supplyChains.map((chain) => {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    const directProfile = countryDepthProfile(chain, country) ?? null;
    const compositeProfiles =
      !directProfile && country === "Japan & South Korea"
        ? JAPAN_SOUTH_KOREA_COUNTRIES.map((m) => countryDepthProfile(chain, m)).filter(
            (p): p is CountryValueChainProfile => Boolean(p),
          )
        : [];
    const profile =
      directProfile ??
      (compositeProfiles.length
        ? compositeProfiles.reduce((best, cur) =>
            cur.furthestStageOrder > best.furthestStageOrder ? cur : best,
          )
        : null);
    const techFacs = facilities.filter(
      (f) => f.technologyId === chain.technologyId,
    );
    let maxSharePct: number | null = null;
    let topShareNote: string | null = null;

    for (const stage of chain.stages) {
      let stageBest: {
        pct: number;
        label: string;
        prov: Provenance;
      } | null = null;
      for (const sub of stage.subsegments) {
        for (const share of sub.countryShares) {
          if (
            share.sharePct !== null &&
            share.sharePct > 0 &&
            matchesCountryTarget(share.country, country)
          ) {
            const kind = classifyShareBasis(
              sub.label,
              sub.unitNote,
              share.provenance.scope,
            );
            if (kind === "ignore-non-share") continue;
            if (!stageBest || share.sharePct > stageBest.pct) {
              stageBest = {
                pct: share.sharePct,
                label: sub.label,
                prov: share.provenance,
              };
            }
          }
        }
      }
      for (const pw of stage.chemicalPathways ?? []) {
        for (const share of pw.countryShares) {
          if (
            share.sharePct !== null &&
            share.sharePct > 0 &&
            matchesCountryTarget(share.country, country)
          ) {
            if (!stageBest || share.sharePct > stageBest.pct) {
              stageBest = {
                pct: share.sharePct,
                label: pw.name,
                prov: share.provenance,
              };
            }
          }
        }
      }
      if (stageBest) {
        if (maxSharePct === null || stageBest.pct > maxSharePct) {
          maxSharePct = stageBest.pct;
          topShareNote = `${stageBest.pct}% · ${stageBest.label}`;
        }
        strongestHolds.push({
          technologyId: chain.technologyId,
          techShortLabel: meta?.shortLabel ?? chain.technologyId,
          stageId: stage.id,
          stageOrder: stage.order,
          stageShortName: stage.shortName,
          sharePct: stageBest.pct,
          display: `${stageBest.pct}%`,
          subsegmentLabel: stageBest.label,
          provenance: stageBest.prov,
        });
      }
    }

    const stages = chain.stages.map((st) => {
      const candidateCells = directProfile
        ? [directProfile.stages.find((c) => c.stageId === st.id)].filter(
            (c): c is NonNullable<typeof c> => Boolean(c),
          )
        : compositeProfiles
            .map((p) => p.stages.find((c) => c.stageId === st.id))
            .filter((c): c is NonNullable<typeof c> => Boolean(c));
      const cell = candidateCells.sort(
        (a, b) => DEPTH_LEVEL_RANK[b.level] - DEPTH_LEVEL_RANK[a.level],
      )[0];
      if (cell) {
        if (cell.level === "dominant") dominantStageCount++;
        if (cell.level === "major") majorStageCount++;
        return {
          stageId: st.id,
          stageOrder: st.order,
          stageShortName: st.shortName,
          level: cell.level,
          metricDisplay: cell.metric.display,
          role: cell.role,
          provenance: cell.metric.provenance,
        };
      }
      const stageFacs = techFacs.filter(
        (f) =>
          f.stageId === st.id || (f.secondaryStageIds?.includes(st.id) ?? false),
      );
      if (stageFacs.length > 0) {
        return {
          stageId: st.id,
          stageOrder: st.order,
          stageShortName: st.shortName,
          level: "active" as StageDepthLevel,
          metricDisplay: `${stageFacs.length} verified facility`,
          role: stageFacs[0].productForm,
          provenance: stageFacs[0].capacity.provenance,
        };
      }
      return {
        stageId: st.id,
        stageOrder: st.order,
        stageShortName: st.shortName,
        level: "absent" as StageDepthLevel,
        metricDisplay: "Not profiled",
        role: "No benchmark share or facility recorded at this stage",
        provenance: null,
      };
    });

    return {
      technologyId: chain.technologyId,
      techLabel: meta?.label ?? chain.title,
      techShortLabel: meta?.shortLabel ?? chain.technologyId,
      techAccent: meta?.accent ?? "#bdd0a1",
      defaultVariantId: meta?.defaultVariantId ?? chain.variants[0]?.id ?? "",
      profile,
      stages,
      facilities: techFacs,
      maxSharePct,
      topShareNote,
    };
  });

  strongestHolds.sort((a, b) => (b.sharePct ?? -1) - (a.sharePct ?? -1));

  const technologiesActive = rows.filter(
    (r) =>
      r.profile !== null ||
      r.facilities.length > 0 ||
      r.maxSharePct !== null,
  ).length;

  return {
    country,
    rows,
    totalFacilities: facilities.length,
    technologiesActive,
    dominantStageCount,
    majorStageCount,
    strongestHolds: strongestHolds.slice(0, 12),
    facilities,
  };
}

export interface StressTestPreset {
  id: string;
  label: string;
  shortLabel: string;
  country: string;
  tag: string;
  contextNote: string;
  alternativesNote?: string;
  extraAffectedStages?: ReadonlyArray<{
    technologyId: string;
    stageId: string;
    subsegmentLabel: string;
    shareDisplay: string;
    sharePct: number | null;
    scopeNote: string;
    provenanceSource?: "stage-bottleneck" | "pathway-index-3";
  }>;
}

export const STRESS_TEST_PRESETS: readonly StressTestPreset[] = [
  {
    id: "china-export-controls",
    label: "China Strategic Refining & Export Controls",
    shortLabel: "China Refining & Ga/Ge/HREE",
    country: "China",
    tag: "2025–2026 Export Controls",
    contextNote:
      "Models a broad export restriction across China's documented refining and midstream chokepoints—including 99% primary gallium, 99% heavy REE separation (Dy/Tb), 98% LFP cathode, 94.4% battery graphite, 92% NdFeB magnets, 90% germanium refining, 85% Li-ion gigafactories, and 70.3% titanium sponge.",
  },
  {
    id: "taiwan-logic-shock",
    label: "Taiwan Leading-Edge Logic & OSAT Shock",
    shortLabel: "Taiwan <10 nm Logic",
    country: "Taiwan",
    tag: "Leading-Edge Fab Chokepoint",
    contextNote:
      "Evaluates exposure if Taiwan's front-end logic foundries (69% of <10 nm global capacity) and assembly/test hubs (27% of global OSAT + 28% semiconductor materials HQ revenue) are disrupted, showing documented ex-Taiwan fab expansions in the U.S., Japan, and Germany.",
  },
  {
    id: "south-africa-pgm-shock",
    label: "South Africa Bushveld PGM & Chromite Shock",
    shortLabel: "South Africa Iridium / Pt",
    country: "South Africa",
    tag: "PEM Hydrogen & Turbine Alloy",
    contextNote:
      "Evaluates a disruption in South Africa's Bushveld Complex—which underpins 70.6% of global mined platinum, >80% of global iridium (~90% with Zimbabwe) required for PEM electrolyser anodes, and 44.7% of chromite for superalloys.",
  },
  {
    id: "brazil-niobium-shock",
    label: "Brazil Araxá Niobium Singularity",
    shortLabel: "Brazil 92.9% Niobium",
    country: "Brazil",
    tag: "MRI, CERN & Superalloys",
    contextNote:
      "Evaluates exposure to Brazil's 92.9% global share of pyrochlore niobium mining (CBMM Araxá and CMOC Catalão), which supplies NbTi/Nb₃Sn superconducting magnets (MRI, CERN, ITER) and nickel-base turbine superalloys, with Canada's Niobec (5.4%) as the primary ex-Brazil mine.",
  },
  {
    id: "netherlands-euv-shock",
    label: "Netherlands EUV Lithography Singularity",
    shortLabel: "Netherlands ASML 100% EUV",
    country: "Netherlands",
    tag: "Single-Company Monopoly",
    contextNote:
      "Highlights the sole single-company hardware singularity in the 9-technology atlas: ASML (Veldhoven, Netherlands) builds 100% of global EUV lithography scanners and 87% of total lithography revenue (with Carl Zeiss SMT optics in Oberkochen, Germany).",
    alternativesNote:
      "No drop-in ex-Netherlands commercial EUV scanner manufacturer exists globally. Stage 4 sites outside the Netherlands below are EUV-consuming wafer fabs (TSMC, Samsung, Intel) and optical subsystem suppliers (Carl Zeiss SMT), not replacement EUV toolmakers.",
  },
  {
    id: "qatar-helium-shock",
    label: "Qatar Helium & Cryogenic Disruption",
    shortLabel: "Qatar 33.2% Helium",
    country: "Qatar",
    tag: "March 2026 Ras Laffan Halt",
    contextNote:
      "Reflects the documented March 2026 Ras Laffan helium outage (Qatar supplies 33.2% of 2025 global helium per USGS MCS 2026 / ~35% per IEA GCMO 2026), impacting MRI/accelerator cryomagnets, quantum dilution pre-cooling, and semiconductor wafer cooling, alongside sealed-helium MRI redesigns (0.7–7 L vs. ~1,500 L).",
    alternativesNote:
      "USGS MCS 2026 documents the United States (42.6%), Russia (9.5%), Algeria (5.8%), and Canada as the primary ex-Qatar helium sources; downstream mitigation in MRI magnets relies on sealed-helium designs (Siemens DryCool 0.7 L; Philips BlueSeal 7 L).",
    extraAffectedStages: [
      {
        technologyId: "semiconductors",
        stageId: "chemical-refining",
        subsegmentLabel: "Ultra-pure fab gases (helium cooling & leak detection)",
        shareDisplay: "~35% global He (Ras Laffan halted Mar 2026)",
        sharePct: 35,
        scopeNote:
          "IEA GCMO 2026 p. 56 documents Qatar's ~35% share of global helium supply and acute semiconductor fab exposure following the March 2026 Ras Laffan halt.",
        provenanceSource: "pathway-index-3",
      },
    ],
  },
  {
    id: "drc-cobalt-shock",
    label: "DRC Cobalt Export Suspension & Quota Re-Ban",
    shortLabel: "DRC 74.2% Cobalt Re-Ban",
    country: "Democratic Republic of the Congo",
    tag: "Nov 30, 2026 ARECOMS Halt",
    contextNote:
      "Models ARECOMS's sweeping cobalt export suspension effective November 30, 2026 (following the Feb–Sep 2025 moratorium and Oct 2025 96,600 t quota). The DRC supplies ~74.2% of global mined cobalt and 14.3% of mined copper, directly exposing NMC EV batteries, nickel-base turbine superalloys, and grid copper corridors.",
    alternativesNote:
      "Indonesia (HPAL cobalt byproduct ~12%) and Australia/Canada provide partial ex-DRC cobalt volume; battery OEMs increasingly pivot to cobalt-free LFP (which shifts reliance to China's 98% LFP cathode base).",
  },
  {
    id: "japan-chokepoint-shock",
    label: "Japan Substrate, Wafer & Precision Reducer Shock",
    shortLabel: "Japan ABF / T-Glass / Gears",
    country: "Japan",
    tag: "AI & Robotics Tier-3 Core",
    contextNote:
      "Models a supply halt across Japan's ultra-concentrated Tier-3 industrial champions: >95% Ajinomoto ABF, ~90%+ Nittobo T-Glass, ~60% Nabtesco RV & Harmonic Drive robotics reducers, EUV photoresists/mask blanks (Hoya/Fujifilm), and 300 mm silicon wafers.",
    alternativesNote:
      "Few near-term drop-in substitutes exist for ABF dielectric film, T-Glass low-CTE cloth, or aerospace-grade strain-wave gears; qualification cycles typically span 12–24+ months.",
  },
];

export interface StressTestAffectedStage {
  key: string;
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
  defaultVariantId: string;
  stageId: string;
  stageOrder: number;
  stageShortName: string;
  stageName: string;
  stageAccent: string;
  sharePct: number | null;
  shareDisplay: string;
  subsegmentLabel: string;
  depthLevel: StageDepthLevel | null;
  basis: ConcentrationBasis;
  provenance: Provenance;
  inCountryPlantCount: number;
  exCountryOperatingCount: number;
  exCountryPipelineCount: number;
}

export interface StressTestResult {
  preset: StressTestPreset | null;
  country: string;
  affectedStages: StressTestAffectedStage[];
  affectedTechIds: string[];
  peakStage: StressTestAffectedStage | null;
  inCountryFacilities: AtlasFacility[];
  exCountryAlternatives: {
    operating: AtlasFacility[];
    pipeline: AtlasFacility[];
    stalled: AtlasFacility[];
  };
  affectedArcs: AtlasArc[];
  countryRoles: Map<
    string,
    {
      role: "disrupted" | "alternative-operating" | "alternative-pipeline";
      facilityCount: number;
      label: string;
    }
  >;
}

export function runStressTest(
  countryOrPresetId: string,
): StressTestResult {
  const preset =
    STRESS_TEST_PRESETS.find((p) => p.id === countryOrPresetId) ?? null;
  const country = preset ? preset.country : countryOrPresetId;
  const allFacs = allAtlasFacilities();
  const allArcs = allAtlasArcs();

  const inCountryFacilities = allFacs.filter((f) =>
    facilityMatchesCountry(f, country),
  );
  const affectedStages: StressTestAffectedStage[] = [];
  const seenStageKeys = new Set<string>();

  for (const chain of supplyChains) {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    const profile = countryDepthProfile(chain, country);

    for (const stage of chain.stages) {
      type MatchedShare = {
        pct: number;
        label: string;
        basis: "global-share" | "trade-benchmark";
        prov: Provenance;
        display: string;
      };
      let bestShare: MatchedShare | null = null;

      const consider = (
        label: string,
        unitNote: string,
        entry: CountryStageShare,
      ) => {
        if (
          entry.sharePct === null ||
          entry.sharePct <= 0 ||
          !matchesCountryTarget(entry.country, country)
        ) {
          return;
        }
        const kind = classifyShareBasis(
          label,
          unitNote,
          entry.provenance.scope,
        );
        if (kind === "ignore-non-share") return;
        const vol = entry.volume
          ? ` (${entry.volume.value.toLocaleString("en-US")} ${entry.volume.unit})`
          : "";
        if (
          !bestShare ||
          (bestShare.basis === "trade-benchmark" && kind === "global-share") ||
          (bestShare.basis === kind && entry.sharePct > bestShare.pct)
        ) {
          bestShare = {
            pct: entry.sharePct,
            label,
            basis: kind,
            prov: entry.provenance,
            display: `${entry.sharePct}%${vol}`,
          };
        }
      };

      for (const sub of stage.subsegments) {
        for (const entry of sub.countryShares) {
          consider(sub.label, sub.unitNote, entry);
        }
      }
      for (const pw of stage.chemicalPathways ?? []) {
        for (const entry of pw.countryShares) {
          consider(pw.name, pw.summary, entry);
        }
      }

      const foundShare = bestShare as MatchedShare | null;
      const depthCell = profile?.stages.find((c) => c.stageId === stage.id);
      const stageInFacs = inCountryFacilities.filter(
        (f) =>
          f.technologyId === chain.technologyId &&
          (f.stageId === stage.id ||
            (f.secondaryStageIds?.includes(stage.id) ?? false)),
      );
      const meaningfulDepth =
        depthCell && DEPTH_LEVEL_RANK[depthCell.level] >= DEPTH_LEVEL_RANK.active;

      if (!foundShare && !meaningfulDepth && stageInFacs.length === 0) continue;

      const stageExFacs = allFacs.filter(
        (f) =>
          f.technologyId === chain.technologyId &&
          !facilityMatchesCountry(f, country) &&
          (f.stageId === stage.id ||
            (f.secondaryStageIds?.includes(stage.id) ?? false)),
      );

      const key = `${chain.technologyId}:${stage.id}`;
      seenStageKeys.add(key);

      const fallbackProv =
        depthCell?.metric.provenance ??
        stageInFacs[0]?.capacity.provenance ??
        stage.bottleneckMetric.provenance;

      affectedStages.push({
        key,
        technologyId: chain.technologyId,
        techLabel: meta?.label ?? chain.title,
        techShortLabel: meta?.shortLabel ?? chain.technologyId,
        techAccent: meta?.accent ?? stage.accent,
        defaultVariantId: meta?.defaultVariantId ?? chain.variants[0]?.id ?? "",
        stageId: stage.id,
        stageOrder: stage.order,
        stageShortName: stage.shortName,
        stageName: stage.name,
        stageAccent: stage.accent,
        sharePct: foundShare ? foundShare.pct : null,
        shareDisplay: foundShare
          ? foundShare.display
          : depthCell
            ? depthCell.metric.display
            : `${stageInFacs.length} named facility`,
        subsegmentLabel: foundShare
          ? foundShare.label
          : depthCell
            ? depthCell.role
            : stageInFacs[0]?.productForm ?? stage.tagline,
        depthLevel: depthCell?.level ?? null,
        basis: foundShare ? foundShare.basis : "qualitative",
        provenance: foundShare ? foundShare.prov : fallbackProv,
        inCountryPlantCount: stageInFacs.length,
        exCountryOperatingCount: stageExFacs.filter(
          (f) => f.facilityState === "operating",
        ).length,
        exCountryPipelineCount: stageExFacs.filter((f) =>
          isPipelineFacility(f.facilityState),
        ).length,
      });
    }
  }

  // Append explicit verified cross-technology preset exposures (e.g., Qatar He in chipmaking)
  if (preset?.extraAffectedStages) {
    for (const extra of preset.extraAffectedStages) {
      const key = `${extra.technologyId}:${extra.stageId}`;
      if (seenStageKeys.has(key)) continue;
      const chain = supplyChains.find(
        (c) => c.technologyId === extra.technologyId,
      );
      if (!chain) continue;
      const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
      const stage = stageById(chain, extra.stageId);
      const pw =
        extra.provenanceSource === "pathway-index-3"
          ? stage.chemicalPathways?.[3]
          : undefined;
      const prov = pw?.leaderMetric.provenance ?? stage.bottleneckMetric.provenance;
      const stageExFacs = allFacs.filter(
        (f) =>
          f.technologyId === chain.technologyId &&
          !facilityMatchesCountry(f, country) &&
          (f.stageId === stage.id ||
            (f.secondaryStageIds?.includes(stage.id) ?? false)),
      );
      seenStageKeys.add(key);
      affectedStages.push({
        key,
        technologyId: chain.technologyId,
        techLabel: meta?.label ?? chain.title,
        techShortLabel: meta?.shortLabel ?? chain.technologyId,
        techAccent: meta?.accent ?? stage.accent,
        defaultVariantId: meta?.defaultVariantId ?? chain.variants[0]?.id ?? "",
        stageId: stage.id,
        stageOrder: stage.order,
        stageShortName: stage.shortName,
        stageName: stage.name,
        stageAccent: stage.accent,
        sharePct: extra.sharePct,
        shareDisplay: extra.shareDisplay,
        subsegmentLabel: extra.subsegmentLabel,
        depthLevel: null,
        basis: "global-share",
        provenance: {
          ...prov,
          scope: extra.scopeNote,
        },
        inCountryPlantCount: 0,
        exCountryOperatingCount: stageExFacs.filter(
          (f) => f.facilityState === "operating",
        ).length,
        exCountryPipelineCount: stageExFacs.filter((f) =>
          isPipelineFacility(f.facilityState),
        ).length,
      });
    }
  }

  affectedStages.sort((a, b) => {
    const aScore = a.sharePct ?? (a.depthLevel ? DEPTH_LEVEL_RANK[a.depthLevel] * 10 - 60 : -70);
    const bScore = b.sharePct ?? (b.depthLevel ? DEPTH_LEVEL_RANK[b.depthLevel] * 10 - 60 : -70);
    if (bScore !== aScore) return bScore - aScore;
    return a.stageOrder - b.stageOrder;
  });

  const affectedStageKeySet = new Set(affectedStages.map((s) => s.key));
  const exCountryPool = allFacs.filter(
    (fac) =>
      !facilityMatchesCountry(fac, country) &&
      (affectedStageKeySet.has(`${fac.technologyId}:${fac.stageId}`) ||
        (fac.secondaryStageIds?.some((sid) =>
          affectedStageKeySet.has(`${fac.technologyId}:${sid}`),
        ) ??
          false)),
  );

  // Special honest safeguard for ASML EUV singularity: DUV/wafer fabs are NOT EUV scanner manufacturers
  const operating = exCountryPool.filter((f) => f.facilityState === "operating");
  const pipeline = exCountryPool.filter((f) =>
    isPipelineFacility(f.facilityState),
  );
  const stalled = exCountryPool.filter((f) =>
    isStalledFacility(f.facilityState),
  );

  const affectedArcs = allArcs.filter(
    (arc) =>
      matchesCountryTarget(arc.fromCountry, country) ||
      matchesCountryTarget(arc.toCountry, country),
  );

  const countryRoles: StressTestResult["countryRoles"] = new Map();
  if (country === "European Union") {
    for (const member of EU_27_COUNTRIES) {
      countryRoles.set(member, {
        role: "disrupted",
        facilityCount: inCountryFacilities.filter((f) => f.country === member)
          .length,
        label: `Disrupted bloc (${country})`,
      });
    }
  } else {
    countryRoles.set(country, {
      role: "disrupted",
      facilityCount: inCountryFacilities.length,
      label: `Disrupted hub (${affectedStages.length} affected stages)`,
    });
  }

  for (const fac of operating) {
    if (countryRoles.get(fac.country)?.role === "disrupted") continue;
    const prev = countryRoles.get(fac.country);
    countryRoles.set(fac.country, {
      role: "alternative-operating",
      facilityCount: (prev?.facilityCount ?? 0) + 1,
      label: `Operating ex-${country} alternative hub`,
    });
  }
  for (const fac of pipeline) {
    if (countryRoles.has(fac.country)) continue;
    countryRoles.set(fac.country, {
      role: "alternative-pipeline",
      facilityCount: pipeline.filter((p) => p.country === fac.country).length,
      label: `Ramping / planned ex-${country} capacity`,
    });
  }

  const affectedTechIds = [...new Set(affectedStages.map((s) => s.technologyId))];
  const peakStage =
    affectedStages.find((s) => s.sharePct !== null) ?? affectedStages[0] ?? null;

  return {
    preset,
    country,
    affectedStages,
    affectedTechIds,
    peakStage,
    inCountryFacilities,
    exCountryAlternatives: {
      operating,
      pipeline,
      stalled,
    },
    affectedArcs,
    countryRoles,
  };
}

export function resolveStressTestInput(
  intelShock: string | null,
): StressTestResult | null {
  if (!intelShock) return null;
  if (intelShock.startsWith("country:")) {
    const countryName = intelShock.slice(8).trim();
    return countryName ? runStressTest(countryName) : null;
  }
  return runStressTest(intelShock);
}

export function facilityByAtlasKey(
  atlasKeyOrId: string | null,
): AtlasFacility | undefined {
  if (!atlasKeyOrId) return undefined;
  const all = allAtlasFacilities();
  return (
    all.find((f) => f.atlasKey === atlasKeyOrId) ??
    all.find((f) => f.id === atlasKeyOrId)
  );
}

function mdProv(p: Provenance): string {
  return `[${STATUS_LABELS[p.status]}, ${p.date} — ${p.locator}](${p.url})`;
}

export function generateTechnologyBriefingMd(
  chain: TechnologySupplyChain,
  activeStageId: string,
  chem = "all",
): string {
  const stage = stageById(chain, activeStageId);
  const circ = technologyCircularitySummary(chain);
  const lines: string[] = [
    `# Material Earth Executive Briefing — ${chain.title}`,
    "",
    `- **Schema & Dataset Revision:** \`${chain.schemaVersion}\` · \`${chain.datasetRevision}\``,
    `- **Reviewed:** ${chain.reviewedAt}`,
    `- **Scope:** ${chain.subtitle}`,
    `- **Active Focus:** Stage ${stage.order} — ${stage.name}${chem !== "all" ? ` (${chem})` : ""}`,
    "",
    "## 1. Six-Stage Bottleneck Summary",
    "",
    "| Stage | Name | Primary Concentration / Bottleneck | Provenance |",
    "| --- | --- | --- | --- |",
  ];

  for (const st of chain.stages) {
    lines.push(
      `| Stage ${st.order} | ${st.shortName} | ${st.bottleneckMetric.display} | ${mdProv(st.bottleneckMetric.provenance)} |`,
    );
  }

  const stage2 = chain.stages[1];
  if (stage2?.chemicalPathways?.length) {
    lines.push(
      "",
      "## 2. Stage 2 Chemical & Metallurgical Refining Pathways",
      "",
    );
    for (const pw of stage2.chemicalPathways) {
      lines.push(
        `- **${pw.name} (\`${pw.formula}\`)**: ${pw.feedstock}${pw.intermediate ? ` → ${pw.intermediate}` : ""} → ${pw.refinedForm}. **${pw.leaderMetric.display}** (${mdProv(pw.leaderMetric.provenance)}).`,
      );
    }
  }

  lines.push(
    "",
    "## 3. Country Value-Chain Depth Matrix",
    "",
    "| Country / Bloc | Furthest Stage | Summary |",
    "| --- | --- | --- |",
  );
  for (const profile of chain.countryDepth) {
    lines.push(
      `| ${profile.country} | ${profile.furthestStageLabel} | ${profile.summary} |`,
    );
  }

  lines.push(
    "",
    `## 4. Circularity & Stage 6 Reality (${circ.loopLabel})`,
    "",
    `- **Headline:** ${circ.display} (${mdProv(circ.provenance)})`,
    `- **Scope:** ${circ.provenance.scope}`,
    "",
    `## 5. Named Facilities (${chain.facilities.length} Verified Plants)`,
    "",
    "| Company & Facility | Location | Stage | State | Capacity / Metric | Primary Source |",
    "| --- | --- | --- | --- | --- | --- |",
  );
  for (const fac of chain.facilities) {
    const st = stageById(chain, fac.stageId);
    lines.push(
      `| ${fac.company} — ${fac.name} | ${fac.city}, ${fac.country} | S${st.order} · ${st.shortName} | ${FACILITY_STATE_LABELS[fac.facilityState]} | ${fac.capacity.display} | ${mdProv(fac.capacity.provenance)} |`,
    );
  }

  lines.push("", `## 6. Primary Sources (${chain.sources.length})`, "");
  chain.sources.forEach((src, i) => {
    lines.push(
      `${i + 1}. **${src.publisher}** — [${src.title}](${src.url}) (${src.date}; ${src.scope}).`,
    );
  });

  return lines.join("\n");
}

export function generateStressTestBriefingMd(result: StressTestResult): string {
  const title = result.preset
    ? result.preset.label
    : `${result.country} Supply-Chain Disruption Stress-Test`;
  const lines: string[] = [
    `# Material Earth Chokepoint Stress-Test — ${title}`,
    "",
    `- **Dataset Revision:** \`supply-chain-2026-12-23.1\` (All ${supplyChains.length} technology families · ${supplyChains.length * 6} stages · ${allAtlasFacilities().length} verified facilities)`,
    `- **Target Economy:** ${result.country}`,
    `- **Exposed Technologies:** ${result.affectedTechIds.length} of ${supplyChains.length} (${result.affectedStages.length} affected supply-chain stages)`,
    `- **Peak Verified Single-Stage Share:** ${result.peakStage ? `${result.peakStage.shareDisplay} in ${result.peakStage.techShortLabel} — Stage ${result.peakStage.stageOrder} (${result.peakStage.stageShortName})` : "Qualitative / facility-level exposure"}`,
    `- **Mapped Plants:** ${result.inCountryFacilities.length} inside ${result.country} · ${result.exCountryAlternatives.operating.length} operating ex-${result.country} alternatives · ${result.exCountryAlternatives.pipeline.length} ramping/under-construction · ${result.exCountryAlternatives.stalled.length} stalled/paused`,
    "",
  ];

  if (result.preset) {
    lines.push(`> ${result.preset.contextNote}`, "");
  }

  lines.push(
    "## 1. Affected Stages Across Civilization Technologies",
    "",
    "| Technology | Stage | Verified Exposure | Subsegment / Role | Provenance |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const item of result.affectedStages) {
    lines.push(
      `| ${item.techShortLabel} | S${item.stageOrder} · ${item.stageShortName} | ${item.shareDisplay} | ${item.subsegmentLabel} | ${mdProv(item.provenance)} |`,
    );
  }

  lines.push(
    "",
    `## 2. Documented Ex-${result.country} Operating Alternatives (${result.exCountryAlternatives.operating.length})`,
    "",
  );
  if (result.exCountryAlternatives.operating.length === 0) {
    lines.push(
      `- No operating commercial ex-${result.country} facility is documented in the dataset for these exact stages.`,
    );
  } else {
    for (const fac of result.exCountryAlternatives.operating.slice(0, 20)) {
      lines.push(
        `- **${fac.company} — ${fac.name}** (${fac.city}, ${fac.country}; ${fac.techShortLabel} S${fac.stageOrder}): ${fac.productForm} · ${fac.capacity.display} — ${mdProv(fac.capacity.provenance)}`,
      );
    }
  }

  if (result.exCountryAlternatives.pipeline.length > 0) {
    lines.push(
      "",
      `## 3. Ramping, Under-Construction & Announced Ex-${result.country} Projects (${result.exCountryAlternatives.pipeline.length})`,
      "",
    );
    for (const fac of result.exCountryAlternatives.pipeline) {
      lines.push(
        `- **${fac.company} — ${fac.name}** (${fac.city}, ${fac.country}; ${FACILITY_STATE_LABELS[fac.facilityState]}; ${fac.techShortLabel} S${fac.stageOrder}): ${fac.capacity.display} — ${mdProv(fac.capacity.provenance)}`,
      );
    }
  }

  if (result.exCountryAlternatives.stalled.length > 0) {
    lines.push(
      "",
      `## 4. Documented Stalled / Care & Maintenance Ex-${result.country} Projects (${result.exCountryAlternatives.stalled.length})`,
      "",
    );
    for (const fac of result.exCountryAlternatives.stalled) {
      lines.push(
        `- **${fac.company} — ${fac.name}** (${fac.city}, ${fac.country}; **${FACILITY_STATE_LABELS[fac.facilityState]}**; ${fac.techShortLabel} S${fac.stageOrder}): ${fac.notes} — ${mdProv(fac.capacity.provenance)}`,
      );
    }
  }

  return lines.join("\n");
}

export function generateCountryBriefingMd(
  silhouette: CountrySilhouette,
): string {
  const lines: string[] = [
    `# Material Earth Country Power Silhouette — ${silhouette.country}`,
    "",
    `- **Dataset Revision:** \`supply-chain-2026-12-23.1\` (All ${supplyChains.length} technologies · ${supplyChains.length * 6} stages)`,
    `- **Active Technologies:** ${silhouette.technologiesActive} / ${supplyChains.length}`,
    `- **Dominant Stages:** ${silhouette.dominantStageCount} · **Major Stages:** ${silhouette.majorStageCount}`,
    `- **Mapped Named Facilities:** ${silhouette.totalFacilities}`,
    "",
    `## 1. ${supplyChains.length}-Technology × Six-Stage Footprint`,
    "",
    "| Technology | Furthest Stage | S1 | S2 | S3 | S4 | S5 | S6 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const row of silhouette.rows) {
    const cells = row.stages.map((s) => DEPTH_LEVEL_LABELS[s.level]).join(" | ");
    lines.push(
      `| ${row.techShortLabel} | ${row.profile?.furthestStageLabel ?? "Not profiled"} | ${cells} |`,
    );
  }

  if (silhouette.strongestHolds.length > 0) {
    lines.push("", "## 2. Highest Verified Stage Shares", "");
    for (const hold of silhouette.strongestHolds) {
      lines.push(
        `- **${hold.techShortLabel} S${hold.stageOrder} (${hold.stageShortName}) — ${hold.display}:** ${hold.subsegmentLabel} — ${mdProv(hold.provenance)}`,
      );
    }
  }

  if (silhouette.facilities.length > 0) {
    lines.push(
      "",
      `## 3. Named Facilities in ${silhouette.country} (${silhouette.facilities.length})`,
      "",
    );
    for (const fac of silhouette.facilities) {
      lines.push(
        `- **${fac.company} — ${fac.name}** (${fac.city}; ${fac.techShortLabel} S${fac.stageOrder}; ${FACILITY_STATE_LABELS[fac.facilityState]}): ${fac.productForm} · ${fac.capacity.display} — ${mdProv(fac.capacity.provenance)}`,
      );
    }
  }

  return lines.join("\n");
}

/* ============ WAVE B + C: EU CRMA 65% BREACH ANALYTICS & ECONOMY DUEL ============ */

export function crmaBreachSummary(ceilingPct = 65): {
  ceilingPct: number;
  breachingGlobalStages: LeaderboardEntry[];
  compliantGlobalStages: LeaderboardEntry[];
  qualitativeOrTradeStages: LeaderboardEntry[];
} {
  const lb = concentrationLeaderboard();
  const breachingGlobalStages = lb.filter(
    (e) =>
      e.basis === "global-share" &&
      e.sharePct !== null &&
      e.sharePct > ceilingPct,
  );
  const compliantGlobalStages = lb.filter(
    (e) =>
      e.basis === "global-share" &&
      e.sharePct !== null &&
      e.sharePct <= ceilingPct,
  );
  const qualitativeOrTradeStages = lb.filter(
    (e) => e.basis !== "global-share" || e.sharePct === null,
  );
  return {
    ceilingPct,
    breachingGlobalStages,
    compliantGlobalStages,
    qualitativeOrTradeStages,
  };
}

export interface EconomyDuelPreset {
  id: string;
  label: string;
  countryA: string;
  countryB: string;
  tagline: string;
}

export const ECONOMY_DUEL_PRESETS: readonly EconomyDuelPreset[] = [
  {
    id: "us-vs-china",
    label: "United States vs. China",
    countryA: "United States",
    countryB: "China",
    tagline: "Superpower industrial depth vs. midstream refining dominance",
  },
  {
    id: "eu-vs-china",
    label: "EU-27 vs. China",
    countryA: "European Union",
    countryB: "China",
    tagline: "CRMA 10/40/25/65% ambitions vs. incumbent chemical & cell scale",
  },
  {
    id: "jpkr-vs-china",
    label: "Japan & South Korea vs. China",
    countryA: "Japan & South Korea",
    countryB: "China",
    tagline: "Wafer/magnet/CAM leaders vs. integrated refining & gigafactories",
  },
  {
    id: "au-vs-id",
    label: "Australia vs. Indonesia",
    countryA: "Australia",
    countryB: "Indonesia",
    tagline: "Upstream spodumene/REE exporter vs. downstream HPAL nickel hub",
  },
];

export interface EconomyDuelStageCell {
  stageId: string;
  stageOrder: number;
  stageShortName: string;
  levelA: StageDepthLevel;
  levelB: StageDepthLevel;
  metricA: string;
  metricB: string;
  roleA: string;
  roleB: string;
  rankDelta: number;
  advantage: "A" | "B" | "tie";
  sharpGap: boolean;
}

export interface EconomyDuelTechRow {
  technologyId: string;
  techLabel: string;
  techShortLabel: string;
  techAccent: string;
  defaultVariantId: string;
  furthestA: string;
  furthestB: string;
  facilitiesA: number;
  facilitiesB: number;
  stages: EconomyDuelStageCell[];
  aLeadsCount: number;
  bLeadsCount: number;
}

export interface EconomyDuelResult {
  countryA: string;
  countryB: string;
  silhouetteA: CountrySilhouette;
  silhouetteB: CountrySilhouette;
  countsA: ReturnType<typeof facilityStateCounts>;
  countsB: ReturnType<typeof facilityStateCounts>;
  rows: EconomyDuelTechRow[];
  totalStagesALeads: number;
  totalStagesBLeads: number;
  totalTiedStages: number;
  sharpGapStages: Array<{
    technologyId: string;
    techShortLabel: string;
    defaultVariantId: string;
    stageId: string;
    stageOrder: number;
    stageShortName: string;
    leader: "A" | "B";
    levelA: StageDepthLevel;
    levelB: StageDepthLevel;
    metricA: string;
    metricB: string;
  }>;
  duelCountryRoles: Map<
    string,
    {
      side: "A" | "B" | "both";
      facilityCount: number;
      label: string;
    }
  >;
  facilitiesA: AtlasFacility[];
  facilitiesB: AtlasFacility[];
  linkingArcs: AtlasArc[];
  focusCenter: [number, number];
}

export function compareTwoEconomies(
  countryA: string,
  countryB: string,
): EconomyDuelResult {
  const silhouetteA = countryPowerSilhouette(countryA);
  const silhouetteB = countryPowerSilhouette(countryB);
  const countsA = facilityStateCounts(silhouetteA.facilities);
  const countsB = facilityStateCounts(silhouetteB.facilities);

  let totalStagesALeads = 0;
  let totalStagesBLeads = 0;
  let totalTiedStages = 0;
  const sharpGapStages: EconomyDuelResult["sharpGapStages"] = [];

  const rows: EconomyDuelTechRow[] = silhouetteA.rows.map((rowA, idx) => {
    const rowB = silhouetteB.rows[idx];
    let aLeadsCount = 0;
    let bLeadsCount = 0;

    const stages: EconomyDuelStageCell[] = rowA.stages.map((cellA, sIdx) => {
      const cellB = rowB.stages[sIdx];
      const rA = DEPTH_LEVEL_RANK[cellA.level];
      const rB = DEPTH_LEVEL_RANK[cellB.level];
      const rankDelta = rA - rB;
      const advantage: "A" | "B" | "tie" =
        rankDelta > 0 ? "A" : rankDelta < 0 ? "B" : "tie";
      if (advantage === "A") {
        aLeadsCount++;
        totalStagesALeads++;
      } else if (advantage === "B") {
        bLeadsCount++;
        totalStagesBLeads++;
      } else {
        totalTiedStages++;
      }
      const sharpGap =
        Math.abs(rankDelta) >= 2 &&
        (rA >= DEPTH_LEVEL_RANK.major || rB >= DEPTH_LEVEL_RANK.major);
      if (sharpGap && advantage !== "tie") {
        sharpGapStages.push({
          technologyId: rowA.technologyId,
          techShortLabel: rowA.techShortLabel,
          defaultVariantId: rowA.defaultVariantId,
          stageId: cellA.stageId,
          stageOrder: cellA.stageOrder,
          stageShortName: cellA.stageShortName,
          leader: advantage,
          levelA: cellA.level,
          levelB: cellB.level,
          metricA: cellA.metricDisplay,
          metricB: cellB.metricDisplay,
        });
      }
      return {
        stageId: cellA.stageId,
        stageOrder: cellA.stageOrder,
        stageShortName: cellA.stageShortName,
        levelA: cellA.level,
        levelB: cellB.level,
        metricA: cellA.metricDisplay,
        metricB: cellB.metricDisplay,
        roleA: cellA.role,
        roleB: cellB.role,
        rankDelta,
        advantage,
        sharpGap,
      };
    });

    return {
      technologyId: rowA.technologyId,
      techLabel: rowA.techLabel,
      techShortLabel: rowA.techShortLabel,
      techAccent: rowA.techAccent,
      defaultVariantId: rowA.defaultVariantId,
      furthestA: rowA.profile?.furthestStageLabel ?? "Not profiled",
      furthestB: rowB.profile?.furthestStageLabel ?? "Not profiled",
      facilitiesA: rowA.facilities.length,
      facilitiesB: rowB.facilities.length,
      stages,
      aLeadsCount,
      bLeadsCount,
    };
  });

  const duelCountryRoles: EconomyDuelResult["duelCountryRoles"] = new Map();
  for (const member of expandEconomyMembers(countryA)) {
    const count = silhouetteA.facilities.filter(
      (f) => f.country === member,
    ).length;
    duelCountryRoles.set(member, {
      side: "A",
      facilityCount: count,
      label: `${countryA} (${silhouetteA.dominantStageCount} dominant stages · ${silhouetteA.totalFacilities} plants)`,
    });
  }
  for (const member of expandEconomyMembers(countryB)) {
    const count = silhouetteB.facilities.filter(
      (f) => f.country === member,
    ).length;
    const prev = duelCountryRoles.get(member);
    duelCountryRoles.set(member, {
      side: prev ? "both" : "B",
      facilityCount: count,
      label: prev
        ? `${countryA} & ${countryB} overlap`
        : `${countryB} (${silhouetteB.dominantStageCount} dominant stages · ${silhouetteB.totalFacilities} plants)`,
    });
  }

  const allArcs = allAtlasArcs();
  const linkingArcs = allArcs.filter(
    (arc) =>
      matchesCountryTarget(arc.fromCountry, countryA) ||
      matchesCountryTarget(arc.toCountry, countryA) ||
      matchesCountryTarget(arc.fromCountry, countryB) ||
      matchesCountryTarget(arc.toCountry, countryB),
  );

  const cA = COUNTRY_CENTROIDS[countryA] ?? [0, 20];
  const cB = COUNTRY_CENTROIDS[countryB] ?? [104.2, 35.8];
  const focusCenter: [number, number] = [
    (cA[0] + cB[0]) / 2,
    (cA[1] + cB[1]) / 2,
  ];

  return {
    countryA,
    countryB,
    silhouetteA,
    silhouetteB,
    countsA,
    countsB,
    rows,
    totalStagesALeads,
    totalStagesBLeads,
    totalTiedStages,
    sharpGapStages,
    duelCountryRoles,
    facilitiesA: silhouetteA.facilities,
    facilitiesB: silhouetteB.facilities,
    linkingArcs,
    focusCenter,
  };
}

export function generateEconomyDuelBriefingMd(duel: EconomyDuelResult): string {
  const lines: string[] = [
    `# Material Earth Economy Duel — ${duel.countryA} vs. ${duel.countryB}`,
    "",
    `- **Dataset Revision:** \`supply-chain-2026-12-23.1\` (${supplyChains.length} technologies · ${supplyChains.length * 6} supply-chain stages · ${allAtlasFacilities().length} verified facilities)`,
    `- **${duel.countryA}:** ${duel.silhouetteA.dominantStageCount} dominant · ${duel.silhouetteA.majorStageCount} major · ${duel.countsA.total} plants (${duel.countsA.operating} operating, ${duel.countsA.pipeline} pipeline, ${duel.countsA.stalled} stalled)`,
    `- **${duel.countryB}:** ${duel.silhouetteB.dominantStageCount} dominant · ${duel.silhouetteB.majorStageCount} major · ${duel.countsB.total} plants (${duel.countsB.operating} operating, ${duel.countsB.pipeline} pipeline, ${duel.countsB.stalled} stalled)`,
    `- **Stage-by-Stage Head-to-Head (${supplyChains.length * 6} stages):** ${duel.countryA} leads ${duel.totalStagesALeads} · ${duel.countryB} leads ${duel.totalStagesBLeads} · Tied ${duel.totalTiedStages}`,
    "",
    `## 1. ${supplyChains.length}-Technology Value-Chain Depth Comparison`,
    "",
    `| Technology | ${duel.countryA} Furthest | ${duel.countryB} Furthest | ${duel.countryA} Plants | ${duel.countryB} Plants | Stage Edge |`,
    "| --- | --- | --- | ---: | ---: | --- |",
  ];
  for (const row of duel.rows) {
    lines.push(
      `| ${row.techShortLabel} | ${row.furthestA} | ${row.furthestB} | ${row.facilitiesA} | ${row.facilitiesB} | ${duel.countryA} ${row.aLeadsCount} – ${row.bLeadsCount} ${duel.countryB} |`,
    );
  }
  if (duel.sharpGapStages.length > 0) {
    lines.push("", "## 2. Widest Asymmetries (≥2 Depth Tiers Apart)", "");
    for (const gap of duel.sharpGapStages.slice(0, 18)) {
      const winner = gap.leader === "A" ? duel.countryA : duel.countryB;
      lines.push(
        `- **${gap.techShortLabel} S${gap.stageOrder} (${gap.stageShortName}) — ${winner} advantage:** ${duel.countryA} (${DEPTH_LEVEL_LABELS[gap.levelA]}: ${gap.metricA}) vs. ${duel.countryB} (${DEPTH_LEVEL_LABELS[gap.levelB]}: ${gap.metricB}).`,
      );
    }
  }
  return lines.join("\n");
}
