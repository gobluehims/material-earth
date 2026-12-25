import { canonicalCountry, data, materialById, sourceById } from "./index";
import { supplyChains } from "./supply-chains";
import {
  allAtlasFacilities,
  TECHNOLOGY_META_BY_ID,
  type AtlasFacility,
} from "./supply-chains/atlas";
import {
  EU_CRMA_CEILING_PCT,
  EXPORT_CONTROL_TIMELINE,
  GEOLOGY_PARADOXES,
  HIDDEN_CHAMPIONS,
  OWNERSHIP_MATRIX,
  type ExportControlEvent,
  type GeologyParadox,
  type HiddenChampion,
  type OwnershipEntry,
} from "./intel-overlays";

export interface CountryMineralHolding {
  materialId: string;
  materialName: string;
  symbol: string;
  measure: "production" | "refining" | "reserves" | "identified-resources";
  value: number | null;
  unit: string;
  displayValue: string;
  worldSharePct: number | null;
  year: number;
  basis: string;
  sourceTitle: string;
  sourceUrl: string;
}

export interface CountryStageExposure {
  technologyId: string;
  techLabel: string;
  techAccent: string;
  stageId: string;
  stageOrder: number;
  stageShortName: string;
  subsegmentLabel: string;
  sharePct: number;
  breachesCrma: boolean;
  note?: string;
  sourceUrl: string;
}

export interface CountryDossier {
  country: string;
  executiveHeadline: string;
  executiveSummary: string;
  mineralHoldings: CountryMineralHolding[];
  stageExposures: CountryStageExposure[];
  crmaBreachCount: number;
  technologiesTouched: string[];
  facilities: AtlasFacility[];
  hiddenChampions: HiddenChampion[];
  geologyParadoxes: GeologyParadox[];
  hostedOwnership: OwnershipEntry[];
  foreignControlledOwnership: OwnershipEntry[];
  controlEvents: ExportControlEvent[];
  specialNuanceNote: string | null;
}

const COUNTRY_NUANCE_NOTES: Readonly<Record<string, string>> = {
  Ukraine:
    "Factual nuance: Ukraine is NOT a top-8 global nickel miner in USGS MCS 2026; its historical nickel role was Class 2 ferronickel smelting (Pobuzhsky Ferronickel Plant processing mostly imported laterite ore for stainless steel, disrupted by war). Ukraine’s verified strategic footprints in Material Earth are titanium mineral concentrates (~2.1–2.2% global TiO₂ in Aerospace), natural graphite (USGS MCS 2026), and semiconductor/atomic-clock noble gases (neon & krypton supply constraints).",
  Russia:
    "Grade nuance: Russia accounts for 5.1% of total global mined nickel (200 kt vs. Indonesia’s 66.7%), yet Norilsk’s magmatic sulfide complex makes Russia disproportionately critical for high-purity Class 1 nickel (jet-turbine superalloys & batteries). Russia also holds ~42.8% of global commercial uranium enrichment (Rosatom SWU), 29.1% of mined antimony, 20.4% of potash (#1 reserves), and 9.4% of ammonia.",
  Bolivia:
    "Resource-vs-Output Paradox: Bolivia holds 23 Mt of measured & indicated lithium resources at Salar de Uyuni (#3 globally; completing South America’s 64 Mt Andean Lithium Triangle with Argentina 28 Mt and Chile 13 Mt), yet produces minimal commercial lithium today because high Mg:Li brine ratios (~20:1) and altitude rainfall disrupt conventional solar evaporation ponds. Bolivia also mines 5.8% of world silver and 4.5% of world antimony.",
  Indonesia:
    "Grade & Ownership Paradox: Indonesia vaulted from <10% to 66.7% of world mined nickel (2.6 Mt) in one decade, yet its laterites feed predominantly Class 2 stainless NPI or acid-heavy HPAL MHP shipped to China (~75% of battery NiSO₄)—and its Morowali/Weda Bay parks are heavily financed and operated by Chinese industrial consortia (Tsingshan, Huayou).",
  Morocco:
    "Civilization Reserve Anchor: Unlike DRC or Indonesia, host flag and state ownership align 100%—Morocco’s state-owned OCP Group holds 50 billion tonnes (68.5%) of Earth’s phosphate rock reserves, anchoring multi-century global food security (zero agricultural substitutes) and LFP battery cathode supply.",
};

function normalizeCountryMatch(candidate: string, target: string): boolean {
  const a = canonicalCountry(candidate).toLowerCase();
  const b = canonicalCountry(target).toLowerCase();
  if (a === b) return true;
  if (b === "burma" && (a === "myanmar" || a === "burma")) return true;
  if (b === "myanmar" && (a === "myanmar" || a === "burma")) return true;
  return false;
}

const worldTotalsMap = new Map<string, number>();
for (const st of data.statistics) {
  if (st.country === "World total" && st.value !== null && st.value > 0) {
    worldTotalsMap.set(`${st.material}|${st.measure}`, st.value);
  }
}
const worldResourcesMap = new Map<string, number>();
for (const ra of data.resourceAssessments) {
  if (ra.country === "World total" && ra.value !== null && ra.value > 0) {
    worldResourcesMap.set(ra.material, ra.value);
  }
}

export function buildCountryDossier(rawCountry: string): CountryDossier {
  const country = canonicalCountry(rawCountry.trim());
  const lower = country.toLowerCase();

  // 1. Mineral holdings from snapshot.json (production, refining, reserves, identified resources)
  const mineralHoldings: CountryMineralHolding[] = [];
  for (const st of data.statistics) {
    if (!normalizeCountryMatch(st.country, country)) continue;
    const mat = materialById[st.material];
    const src = sourceById[st.source];
    if (!mat) continue;
    const worldTotal = worldTotalsMap.get(`${st.material}|${st.measure}`);
    const worldSharePct =
      st.value !== null && worldTotal
        ? Math.round((st.value / worldTotal) * 1000) / 10
        : null;
    mineralHoldings.push({
      materialId: mat.id,
      materialName: mat.name,
      symbol: mat.symbol,
      measure: st.measure,
      value: st.value,
      unit: st.unit,
      displayValue:
        st.value === null
          ? st.qualifier
          : `${st.value.toLocaleString("en-US")} ${st.unit}`,
      worldSharePct,
      year: st.year,
      basis: st.basis,
      sourceTitle: src?.title ?? "USGS MCS 2026",
      sourceUrl: src?.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
    });
  }
  for (const ra of data.resourceAssessments) {
    if (ra.category !== "identified") continue;
    if (!normalizeCountryMatch(ra.country, country)) continue;
    const mat = materialById[ra.material];
    const src = sourceById[ra.source];
    if (!mat) continue;
    const worldTotal = worldResourcesMap.get(ra.material);
    const worldSharePct =
      ra.value !== null && worldTotal
        ? Math.round((ra.value / worldTotal) * 1000) / 10
        : null;
    mineralHoldings.push({
      materialId: mat.id,
      materialName: mat.name,
      symbol: mat.symbol,
      measure: "identified-resources",
      value: ra.value,
      unit: ra.unit,
      displayValue:
        ra.value === null
          ? ra.qualifier
          : `${ra.value.toLocaleString("en-US")} ${ra.unit}`,
      worldSharePct,
      year: ra.year,
      basis: ra.basis,
      sourceTitle: src?.title ?? "USGS MCS 2026",
      sourceUrl: src?.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
    });
  }
  mineralHoldings.sort(
    (a, b) => (b.worldSharePct ?? -1) - (a.worldSharePct ?? -1),
  );

  // 2. Supply-chain stage exposures across all 15 technologies
  const stageExposures: CountryStageExposure[] = [];
  const techSet = new Set<string>();
  for (const chain of supplyChains) {
    const meta = TECHNOLOGY_META_BY_ID[chain.technologyId];
    for (const stage of chain.stages) {
      for (const sub of stage.subsegments) {
        for (const sh of sub.countryShares) {
          if (sh.sharePct === null || sh.sharePct <= 0) continue;
          if (!normalizeCountryMatch(sh.country, country)) continue;
          techSet.add(chain.technologyId);
          stageExposures.push({
            technologyId: chain.technologyId,
            techLabel: meta?.shortLabel ?? chain.title,
            techAccent: meta?.accent ?? stage.accent,
            stageId: stage.id,
            stageOrder: stage.order,
            stageShortName: stage.shortName,
            subsegmentLabel: sub.label,
            sharePct: sh.sharePct,
            breachesCrma: sh.sharePct >= EU_CRMA_CEILING_PCT,
            note: sh.provenance.scope,
            sourceUrl: sh.provenance.url,
          });
        }
      }
    }
  }
  stageExposures.sort((a, b) => b.sharePct - a.sharePct);

  // 3. Facilities & Hidden Champions
  const facilities = allAtlasFacilities().filter((f) =>
    normalizeCountryMatch(f.country, country),
  );
  for (const f of facilities) techSet.add(f.technologyId);

  const hiddenChampions = HIDDEN_CHAMPIONS.filter((c) =>
    normalizeCountryMatch(c.country, country),
  );
  for (const hc of hiddenChampions) {
    for (const tid of hc.affectedTechIds) techSet.add(tid);
  }

  // 4. Geology paradoxes touching this country
  const geologyParadoxes = GEOLOGY_PARADOXES.filter((px) => {
    const blob = [
      px.headline,
      px.whyTonnageLies,
      px.misconceptionClarification,
      px.priceCrashNote,
      px.focusPoint.label,
      px.secondaryPoint.label,
      ...px.grades.flatMap((g) => g.keyCountries),
    ]
      .join(" ")
      .toLowerCase();
    return (
      blob.includes(lower) ||
      (lower === "democratic republic of the congo" && blob.includes("drc")) ||
      (lower === "united states" &&
        (blob.includes("u.s.") || blob.includes("usa") || blob.includes("california"))) ||
      (lower === "united kingdom" && blob.includes("(uk)")) ||
      (lower === "burma" && blob.includes("myanmar"))
    );
  });

  // 5. Flag vs Owner links
  const hostedOwnership = OWNERSHIP_MATRIX.filter((o) =>
    normalizeCountryMatch(o.hostCountry, country),
  );
  const foreignControlledOwnership = OWNERSHIP_MATRIX.filter(
    (o) =>
      !normalizeCountryMatch(o.hostCountry, country) &&
      (o.ownerHomeCountry.toLowerCase().includes(lower) ||
        o.primaryOfftakeCountry.toLowerCase().includes(lower) ||
        (lower === "united states" && o.ownerHomeCountry.toLowerCase().includes("united states"))),
  );

  // 6. Export-control & policy timeline events
  const controlEvents = EXPORT_CONTROL_TIMELINE.filter((ev) => {
    const text = `${ev.actor} ${ev.title} ${ev.impact}`.toLowerCase();
    return (
      text.includes(lower) ||
      (lower === "democratic republic of the congo" && text.includes("drc")) ||
      (lower === "united states" &&
        (text.includes("u.s.") || text.includes("united states"))) ||
      (lower === "russia" && text.includes("russian"))
    );
  });

  const crmaBreachCount = stageExposures.filter((e) => e.breachesCrma).length;
  const topStage = stageExposures[0];
  const topMineral = mineralHoldings[0];

  let executiveHeadline = `${country} — Global Material Footprint`;
  if (crmaBreachCount > 0 && topStage) {
    executiveHeadline = `${country}: ${crmaBreachCount} EU CRMA (>65%) chokepoint${crmaBreachCount > 1 ? "s" : ""} · Peak ${topStage.sharePct.toFixed(1)}% in ${topStage.techLabel}`;
  } else if (hiddenChampions.length > 0) {
    executiveHeadline = `${country}: ${hiddenChampions.length} Hidden Champion${hiddenChampions.length > 1 ? "s" : ""} across ${techSet.size} technologies`;
  } else if (topStage) {
    executiveHeadline = `${country}: Peak ${topStage.sharePct.toFixed(1)}% in ${topStage.techLabel} (${topStage.stageShortName})`;
  } else if (topMineral && topMineral.worldSharePct !== null) {
    executiveHeadline = `${country}: ${topMineral.worldSharePct.toFixed(1)}% of world ${topMineral.materialName} (${topMineral.measure})`;
  }

  const summaryParts: string[] = [];
  if (stageExposures.length > 0) {
    summaryParts.push(
      `Documented in ${stageExposures.length} supply-chain subsegment${stageExposures.length > 1 ? "s" : ""} across ${techSet.size} technology chain${techSet.size > 1 ? "s" : ""}`,
    );
  }
  if (mineralHoldings.length > 0) {
    const leadMinerals = mineralHoldings
      .filter((m) => m.worldSharePct !== null && m.worldSharePct >= 5)
      .slice(0, 3)
      .map((m) => `${m.materialName} (${m.worldSharePct}% ${m.measure === "identified-resources" ? "resources" : m.measure})`);
    if (leadMinerals.length) {
      summaryParts.push(`key USGS MCS 2026 shares in ${leadMinerals.join(", ")}`);
    }
  }
  if (hiddenChampions.length > 0) {
    summaryParts.push(
      `home to ${hiddenChampions.length} verified Hidden Champion${hiddenChampions.length > 1 ? "s" : ""} (${hiddenChampions.slice(0, 3).map((c) => c.company).join(", ")})`,
    );
  }
  if (hostedOwnership.length > 0) {
    summaryParts.push(
      `${hostedOwnership.length} flagship Flag-vs-Owner asset${hostedOwnership.length > 1 ? "s" : ""}`,
    );
  }
  const executiveSummary =
    summaryParts.length > 0
      ? `${summaryParts.join("; ")}.`
      : `${country} has limited primary tonnage in Material Earth’s top-producer tables; inspect regional nuances or trade corridors below.`;

  return {
    country,
    executiveHeadline,
    executiveSummary,
    mineralHoldings,
    stageExposures,
    crmaBreachCount,
    technologiesTouched: Array.from(techSet),
    facilities,
    hiddenChampions,
    geologyParadoxes,
    hostedOwnership,
    foreignControlledOwnership,
    controlEvents,
    specialNuanceNote: COUNTRY_NUANCE_NOTES[country] ?? null,
  };
}

let cachedCountries: string[] | null = null;
export function allDossierCountries(): string[] {
  if (cachedCountries) return cachedCountries;
  const set = new Set<string>([
    "China",
    "United States",
    "Russia",
    "Ukraine",
    "Indonesia",
    "Bolivia",
    "Chile",
    "Argentina",
    "Australia",
    "Canada",
    "Democratic Republic of the Congo",
    "Japan",
    "South Korea",
    "Morocco",
    "Kazakhstan",
    "India",
    "France",
    "Germany",
    "Norway",
    "Finland",
    "Switzerland",
    "United Kingdom",
    "Taiwan",
    "Netherlands",
    "Mexico",
    "Peru",
    "Brazil",
    "South Africa",
    "Qatar",
    "Burma",
    "Namibia",
    "Belarus",
    "Tajikistan",
  ]);
  for (const st of data.statistics) {
    if (st.country !== "World total" && st.country !== "Other countries") {
      set.add(canonicalCountry(st.country));
    }
  }
  for (const f of allAtlasFacilities()) {
    set.add(canonicalCountry(f.country));
  }
  for (const hc of HIDDEN_CHAMPIONS) {
    set.add(canonicalCountry(hc.country));
  }
  cachedCountries = Array.from(set).sort((a, b) => a.localeCompare(b));
  return cachedCountries;
}
