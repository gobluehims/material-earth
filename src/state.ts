import {
  canonicalCountry,
  data,
  materialById,
  preferredVariantSelection,
  variantById,
} from "./data";
import { supplyChainForTechnology } from "./data/supply-chains";
import { STRESS_TEST_PRESETS } from "./data/supply-chains/atlas";
import type { Measure, View } from "./types";
import { batteryRows } from "./data/battery.mjs";

const defaultVariant = data.technologies[0].variants[0];
const defaultSelection = preferredVariantSelection(defaultVariant);

export type SupplyChainChemistry = string;
export type IntelScope = "tech" | "global";
export type IntelDeck =
  | "chain"
  | "stress"
  | "duel"
  | "champions"
  | "truth"
  | "scale"
  | "plants"
  | "leaderboard"
  | "country";
export type IntelPlantFilter = "all" | "operating" | "pipeline" | "stalled";
export type HorizonMode = "actual-2025" | "pipeline-2030f";

export interface State {
  variant: string;
  component: string;
  material: string;
  country: string | null;
  site: string | null;
  view: View;
  geoLayer: "routes" | "sites" | "chain";
  supplyStage: string;
  supplyChem: SupplyChainChemistry;
  supplyFacility: string | null;
  /** Unified Palantir-style composable Earth state */
  intelScope: IntelScope;
  intelDeck: IntelDeck;
  intelShock: string | null;
  dualShockB: string | null;
  byproductHostId: string | null;
  byproductDropPct: number;
  ttsPhase: number;
  showHiddenChampions: boolean;
  selectedChampion: string | null;
  championShockId: string | null;
  intelCountry: string;
  intelPlantFilter: IntelPlantFilter;
  intelTechFilter: string;
  intelStageOrder: number | "all";
  showShading: boolean;
  showPlants: boolean;
  showArcs: boolean;
  showMaritime: boolean;
  selectedChokepoint: string | null;
  showCrmaCeiling: boolean;
  horizonMode: HorizonMode;
  duelCountryA: string;
  duelCountryB: string;
  showSitesOverlay: boolean;
  showRouteOverlay: boolean;
  briefingId: string | null;
  briefingStep: number;
  batteryReturn: boolean;
  measure: Measure;
  compareMode: "battery" | "variants" | "materials";
  batteryCapacity: number;
  batteryComponent: string;
  compareA: string;
  compareB: string;
  compareMaterialA: string;
  compareMaterialB: string;
  tonnageOpen: boolean;
  tonnageTab: "countries" | "knowledge";
  reducedMotion: boolean;
  autoRotate: boolean;
  opacity: number;
  basemap: "natural" | "atlas";
}

function parseBoolFlag(
  q: URLSearchParams,
  key: string,
  fallback: boolean,
): boolean {
  const val = q.get(key);
  if (val === "0" || val === "false") return false;
  if (val === "1" || val === "true") return true;
  return fallback;
}

export function initialState(): State {
  const q = new URLSearchParams(location.search);
  const vEntry =
    variantById[q.get("variant") ?? ""] ?? variantById[defaultVariant.id];
  const v = vEntry.variant;
  const chain = supplyChainForTechnology(vEntry.tech.id);
  const preferred = preferredVariantSelection(v);
  const c =
    v.components.find((comp) => comp.id === q.get("component")) ??
    v.components.find((comp) => comp.id === preferred.component) ??
    v.components[0];
  const requestedMaterial = q.get("material") ?? "";
  const material = Object.hasOwn(materialById, requestedMaterial)
    ? requestedMaterial
    : q.has("component")
      ? (c.materials[0]?.material ?? preferred.material)
      : preferred.material;
  const site = data.sites.find((item) => item.id === q.get("site"));
  const country = site?.country ?? q.get("country");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rawView = q.get("view");
  const legacyAtlasView = rawView === "atlas";
  const requestedView =
    rawView === "translucent"
      ? "both"
      : legacyAtlasView
        ? "surface"
        : rawView;

  const hasChainParams = ["stage", "chainChem", "facility"].some((key) =>
    q.has(key),
  );
  const hasLegacyAtlasParams = [
    "atlasTab",
    "atlasCountry",
    "atlasShock",
  ].some((key) => q.has(key));
  const hasUnifiedIntelParams = [
    "scope",
    "deck",
    "shock",
    "shockB",
    "host",
    "hostDrop",
    "tts",
    "champions",
    "champion",
    "cshock",
    "intelCountry",
    "plants",
    "techFilter",
    "stageTier",
    "briefing",
    "shading",
    "showPlants",
    "arcs",
    "maritime",
    "strait",
    "crma",
    "horizon",
    "duelA",
    "duelB",
    "mrds",
    "routeOverlay",
  ].some((key) => q.has(key));
  const hasExploreSelection = [
    "variant",
    "component",
    "material",
    "measure",
    "country",
    "site",
    "tonnage",
    "layer",
    "from",
  ].some((key) => q.has(key));
  const hasComparisonSelection = [
    "compareMode",
    "compareA",
    "compareB",
    "mapA",
    "mapB",
    "capacity",
    "batteryComponent",
  ].some((key) => q.has(key));

  // Normalize unified & legacy World Atlas URL parameters onto the single Explore Earth
  const isLegacyAtlas = legacyAtlasView || hasLegacyAtlasParams;
  const rawScope = q.get("scope");
  const intelScope: IntelScope =
    rawScope === "global"
      ? "global"
      : rawScope === "tech"
        ? "tech"
        : isLegacyAtlas
          ? "global"
          : "tech";

  const rawLegacyTab = q.get("atlasTab") ?? "";
  const rawDeck = q.get("deck") ?? "";
  const legacyDeckMap: Record<string, IntelDeck> = {
    stress: "stress",
    globe: "plants",
    leaderboard: "leaderboard",
    country: "country",
  };
  const intelDeck: IntelDeck = (
    [
      "chain",
      "stress",
      "duel",
      "champions",
      "truth",
      "scale",
      "plants",
      "leaderboard",
      "country",
    ].includes(rawDeck)
      ? rawDeck
      : legacyDeckMap[rawLegacyTab] ??
        (isLegacyAtlas
          ? "stress"
          : intelScope === "global"
            ? "stress"
            : "chain")
  ) as IntelDeck;

  const parseShockParam = (raw: string): string | null => {
    const preset = STRESS_TEST_PRESETS.find((p) => p.id === raw);
    if (preset) return preset.id;
    if (raw.startsWith("country:") && raw.length > 8) {
      return `country:${canonicalCountry(raw.slice(8).trim())}`;
    }
    return null;
  };
  const rawShock = q.get("shock") ?? q.get("atlasShock") ?? "";
  const validPreset = STRESS_TEST_PRESETS.find((p) => p.id === rawShock);
  const intelShock: string | null =
    parseShockParam(rawShock) ??
    (isLegacyAtlas && intelDeck === "stress" && !q.get("atlasCountry")
      ? "china-export-controls"
      : isLegacyAtlas && intelDeck === "stress" && q.get("atlasCountry")
        ? `country:${canonicalCountry(q.get("atlasCountry")!.trim())}`
        : null);

  const rawShockB = q.get("shockB") ?? "";
  const dualShockB = parseShockParam(rawShockB);

  const rawHost = q.get("host") ?? "";
  const byproductHostId =
    rawHost && /^[a-z0-9-]+$/.test(rawHost) ? rawHost : null;
  const rawHostDropStr = q.get("hostDrop");
  const rawHostDrop =
    rawHostDropStr !== null && rawHostDropStr !== ""
      ? Number(rawHostDropStr)
      : NaN;
  const byproductDropPct =
    Number.isFinite(rawHostDrop) && rawHostDrop >= 5 && rawHostDrop <= 80
      ? Math.round(rawHostDrop)
      : 25;
  const rawTtsStr = q.get("tts");
  const rawTts =
    rawTtsStr !== null && rawTtsStr !== "" ? Number(rawTtsStr) : NaN;
  const ttsPhase =
    Number.isInteger(rawTts) && rawTts >= 0 && rawTts <= 3 ? rawTts : 1;

  const rawChampion = q.get("champion") ?? "";
  const selectedChampion =
    rawChampion && /^[a-z0-9-]+$/.test(rawChampion) ? rawChampion : null;
  const rawCShock = q.get("cshock") ?? "";
  const championShockId =
    rawCShock && /^[a-z0-9-]+$/.test(rawCShock) ? rawCShock : null;
  const showHiddenChampions =
    parseBoolFlag(q, "champions", false) ||
    Boolean(selectedChampion) ||
    Boolean(championShockId);

  const rawIntelCountry =
    q.get("intelCountry")?.trim() ?? q.get("atlasCountry")?.trim() ?? "";
  const intelCountry = rawIntelCountry
    ? canonicalCountry(rawIntelCountry)
    : validPreset
      ? validPreset.country
      : "China";

  const rawPlantFilter = q.get("plants") ?? "";
  const intelPlantFilter: IntelPlantFilter = (
    ["all", "operating", "pipeline", "stalled"].includes(rawPlantFilter)
      ? rawPlantFilter
      : "all"
  ) as IntelPlantFilter;

  const intelTechFilter = q.get("techFilter")?.trim() || "all";
  const rawStageTier = Number(q.get("stageTier"));
  const intelStageOrder: number | "all" =
    Number.isInteger(rawStageTier) && rawStageTier >= 1 && rawStageTier <= 6
      ? rawStageTier
      : "all";

  const showShading = parseBoolFlag(q, "shading", true);
  const showPlants = parseBoolFlag(q, "showPlants", true);
  const showArcs = parseBoolFlag(q, "arcs", true);
  const showMaritime = parseBoolFlag(q, "maritime", false);
  const rawStrait = q.get("strait") ?? "";
  const selectedChokepoint =
    rawStrait && /^[a-z0-9-]+$/.test(rawStrait) ? rawStrait : null;
  const showCrmaCeiling = parseBoolFlag(q, "crma", true);
  const horizonMode: HorizonMode =
    q.get("horizon") === "2030f" ? "pipeline-2030f" : "actual-2025";
  const rawDuelA = q.get("duelA")?.trim() ?? "";
  const rawDuelB = q.get("duelB")?.trim() ?? "";
  const duelCountryA = rawDuelA ? canonicalCountry(rawDuelA) : "United States";
  const duelCountryB = rawDuelB ? canonicalCountry(rawDuelB) : "China";
  const showSitesOverlay = parseBoolFlag(q, "mrds", false);
  const showRouteOverlay = parseBoolFlag(q, "routeOverlay", false);

  const rawBriefing = q.get("briefing") ?? "";
  const briefingId =
    rawBriefing && /^[a-z0-9-]+$/.test(rawBriefing) ? rawBriefing : null;
  const rawStep = Number(q.get("step"));
  const briefingStep =
    Number.isInteger(rawStep) && rawStep >= 0 && rawStep < 10 ? rawStep : 0;

  const requestedLayer = q.get("layer");
  const geoLayer: State["geoLayer"] =
    requestedLayer === "routes"
      ? "routes"
      : requestedLayer === "sites"
        ? "sites"
        : requestedLayer === "chain" && chain
          ? "chain"
          : (hasChainParams || isLegacyAtlas || hasUnifiedIntelParams) && chain
            ? "chain"
            : !hasExploreSelection &&
                !hasComparisonSelection &&
                !requestedView &&
                chain
              ? "chain"
              : !hasExploreSelection &&
                  !hasComparisonSelection &&
                  !requestedView
                ? "routes"
                : "sites";

  const requestedStage = q.get("stage") ?? "";
  const supplyStage =
    chain?.stages.find((stage) => stage.id === requestedStage)?.id ??
    chain?.stages[0]?.id ??
    "raw-extraction";
  const requestedChem = q.get("chainChem") ?? "";
  const validVariantIds = new Set(
    chain?.variants.map((item) => item.id) ?? [],
  );
  const supplyChem: SupplyChainChemistry = validVariantIds.has(requestedChem)
    ? requestedChem
    : "all";
  const requestedFacility = q.get("facility") ?? "";
  const supplyFacility =
    intelScope === "global" && requestedFacility
      ? requestedFacility
      : chain?.facilities.find((item) => item.id === requestedFacility)?.id ??
        null;

  const requestedCompareMode = q.get("compareMode");
  const compareMode =
    requestedCompareMode === "materials" || requestedCompareMode === "variants"
      ? requestedCompareMode
      : "battery";
  const materialComparison = compareMode === "materials";
  const compareOptions = materialComparison ? materialById : variantById;
  const compareA = q.get("compareA") ?? "";
  const compareB = q.get("compareB") ?? "";

  const state: State = {
    variant: v.id,
    component: c.id,
    material:
      site && !site.materials.includes(material) ? site.materials[0] : material,
    country: country ? canonicalCountry(country) : null,
    site: site?.id ?? null,
    view: (["surface", "both", "map", "statistics", "compare"].includes(
      requestedView ?? "",
    )
      ? requestedView
      : !hasExploreSelection &&
          hasComparisonSelection &&
          !hasChainParams &&
          !isLegacyAtlas &&
          !hasUnifiedIntelParams
        ? "compare"
        : "surface") as View,
    geoLayer,
    supplyStage,
    supplyChem,
    supplyFacility,
    intelScope,
    intelDeck,
    intelShock,
    dualShockB,
    byproductHostId,
    byproductDropPct,
    ttsPhase,
    showHiddenChampions,
    selectedChampion,
    championShockId,
    intelCountry,
    intelPlantFilter,
    intelTechFilter,
    intelStageOrder,
    showShading,
    showPlants,
    showArcs,
    showMaritime: showMaritime || Boolean(selectedChokepoint),
    selectedChokepoint,
    showCrmaCeiling,
    horizonMode,
    duelCountryA,
    duelCountryB,
    showSitesOverlay,
    showRouteOverlay,
    briefingId,
    briefingStep,
    batteryReturn: q.get("from") === "battery",
    measure: (["production", "reserves", "refining"].includes(
      q.get("measure") ?? "",
    )
      ? q.get("measure")
      : preferred.measure) as Measure,
    compareMode,
    batteryCapacity: (() => {
      const value = Number(q.get("capacity"));
      return Number.isFinite(value) && value >= 1 && value <= 200 ? value : 75;
    })(),
    batteryComponent: [
      "all",
      "cathode",
      "anode",
      "collectors",
      "separator",
      "electrolyte",
    ].includes(q.get("batteryComponent") ?? "")
      ? q.get("batteryComponent")!
      : "all",
    compareA: Object.hasOwn(compareOptions, compareA)
      ? compareA
      : materialComparison
        ? "lithium"
        : "nmc",
    compareB: Object.hasOwn(compareOptions, compareB)
      ? compareB
      : materialComparison
        ? "nickel"
        : "lfp",
    compareMaterialA: q.get("mapA") ?? "",
    compareMaterialB: q.get("mapB") ?? "",
    tonnageOpen: q.get("tonnage") === "open",
    tonnageTab: q.get("tonnageTab") === "knowledge" ? "knowledge" : "countries",
    reducedMotion: reduce,
    autoRotate:
      geoLayer === "sites" &&
      !reduce &&
      !country &&
      !site &&
      intelScope === "tech",
    opacity: 0.3,
    basemap: "natural",
  };
  if (state.view === "compare" && state.compareMode === "battery") {
    if (!q.has("material")) state.material = "nickel";
    const rows = batteryRows(state.batteryCapacity);
    const row = rows.find((r) => r.material === state.material) ?? rows[1];
    state.variant = ["iron", "phosphorus"].includes(row.material)
      ? "lfp"
      : "nmc";
    state.material = row.material;
    state.component = ["separator", "electrolyte"].includes(
      state.batteryComponent,
    )
      ? state.batteryComponent
      : row.component;
    if (!["all", "separator", "electrolyte"].includes(state.batteryComponent))
      state.batteryComponent = row.component;
    if (state.batteryComponent === "all" && row.component === "collectors")
      state.batteryComponent = "collectors";
    if (state.measure === "reserves") state.measure = "production";
  }
  return state;
}

export type Action =
  | { type: "restore"; state: State }
  | { type: "variant"; id: string }
  | { type: "component"; id: string }
  | { type: "material"; id: string }
  | { type: "country"; name: string | null }
  | { type: "site"; id: string }
  | { type: "patch"; patch: Partial<State> };

export function reducer(s: State, a: Action): State {
  if (a.type === "restore")
    return {
      ...a.state,
      reducedMotion: s.reducedMotion,
      basemap: s.basemap,
      opacity: s.opacity,
      autoRotate: false,
    };
  if (a.type === "patch") return { ...s, ...a.patch };
  if (a.type === "variant") {
    const entry = variantById[a.id];
    const v = entry?.variant;
    if (!v) return s;
    const prevTechId = variantById[s.variant]?.tech.id;
    const sameTech = prevTechId === entry.tech.id;
    const preferred = preferredVariantSelection(v, s.measure);
    const nextChain = supplyChainForTechnology(entry.tech.id);
    const useChain =
      Boolean(nextChain) &&
      (s.geoLayer === "chain" || (!sameTech && s.geoLayer !== "routes"));
    const nextDefaultStage = nextChain?.stages[0]?.id ?? "raw-extraction";
    const nextVariantIds = new Set(
      nextChain?.variants.map((item) => item.id) ?? [],
    );
    return {
      ...s,
      variant: v.id,
      view: s.view === "both" ? "both" : "surface",
      geoLayer: useChain ? "chain" : "routes",
      intelScope: "tech",
      intelDeck: "chain",
      supplyStage:
        useChain &&
        sameTech &&
        nextChain?.stages.some((st) => st.id === s.supplyStage)
          ? s.supplyStage
          : nextDefaultStage,
      supplyChem:
        useChain && sameTech && nextVariantIds.has(v.id) ? v.id : "all",
      supplyFacility: null,
      batteryReturn: false,
      component: preferred.component,
      material: preferred.material,
      measure: preferred.measure,
      country: null,
      site: null,
      tonnageOpen: preferred.quantitative ? s.tonnageOpen : false,
      autoRotate: false,
    };
  }
  if (a.type === "component") {
    const c = variantById[s.variant].variant.components.find(
      (comp) => comp.id === a.id,
    );
    if (!c) return s;
    return {
      ...s,
      component: c.id,
      geoLayer: "sites",
      intelScope: "tech",
      supplyFacility: null,
      material: c.materials[0]?.material ?? s.material,
      country: null,
      site: null,
      autoRotate: false,
    };
  }
  if (a.type === "material")
    return data.materials.some((m) => m.id === a.id)
      ? {
          ...s,
          material: a.id,
          geoLayer: "sites",
          intelScope: "tech",
          supplyFacility: null,
          country: null,
          site: null,
          autoRotate: false,
        }
      : s;
  if (a.type === "country")
    return {
      ...s,
      country: a.name,
      geoLayer:
        s.geoLayer === "chain" ? "chain" : a.name ? "sites" : s.geoLayer,
      site: null,
      supplyFacility: null,
      autoRotate: false,
    };
  const site = data.sites.find((x) => x.id === a.id);
  return site
    ? {
        ...s,
        site: site.id,
        geoLayer: s.showSitesOverlay && s.geoLayer === "chain" ? "chain" : "sites",
        supplyFacility: null,
        country: canonicalCountry(site.country),
        material: site.materials.includes(s.material)
          ? s.material
          : site.materials[0],
        autoRotate: false,
      }
    : s;
}

export function writeUrl(s: State, mode: "replace" | "push" = "replace") {
  const q = new URLSearchParams();
  const defaultChain = supplyChainForTechnology(
    variantById[defaultVariant.id].tech.id,
  );
  const defaultLayer = defaultChain ? "chain" : "routes";
  const defaultStageId = defaultChain?.stages[0]?.id ?? "raw-extraction";
  const activeChain = supplyChainForTechnology(
    variantById[s.variant]?.tech.id ?? "",
  );
  const activeDefaultStageId = activeChain?.stages[0]?.id ?? "raw-extraction";

  const hasCustomIntel =
    s.intelScope !== "tech" ||
    s.intelDeck !== "chain" ||
    Boolean(s.intelShock) ||
    Boolean(s.dualShockB) ||
    Boolean(s.byproductHostId) ||
    s.byproductDropPct !== 25 ||
    s.ttsPhase !== 1 ||
    s.showHiddenChampions ||
    Boolean(s.selectedChampion) ||
    Boolean(s.championShockId) ||
    s.intelCountry !== "China" ||
    s.intelPlantFilter !== "all" ||
    s.intelTechFilter !== "all" ||
    s.intelStageOrder !== "all" ||
    !s.showShading ||
    !s.showPlants ||
    !s.showArcs ||
    s.showMaritime ||
    Boolean(s.selectedChokepoint) ||
    !s.showCrmaCeiling ||
    s.horizonMode !== "actual-2025" ||
    s.duelCountryA !== "United States" ||
    s.duelCountryB !== "China" ||
    s.showSitesOverlay ||
    s.showRouteOverlay ||
    Boolean(s.briefingId);

  const isDefaultHome =
    s.view === "surface" &&
    s.compareMode === "battery" &&
    s.geoLayer === defaultLayer &&
    s.supplyStage === defaultStageId &&
    s.supplyChem === "all" &&
    !s.supplyFacility &&
    !hasCustomIntel &&
    s.variant === defaultVariant.id &&
    s.component === defaultSelection.component &&
    s.material === defaultSelection.material &&
    s.measure === defaultSelection.measure &&
    s.batteryCapacity === 75 &&
    s.batteryComponent === "all" &&
    !s.batteryReturn &&
    !s.tonnageOpen &&
    s.tonnageTab === "countries" &&
    !s.country &&
    !s.site;

  if (!isDefaultHome) {
    if (s.view !== "surface" || !hasCustomIntel || s.geoLayer !== "chain") {
      q.set("view", s.view);
    }
    if (s.geoLayer === "routes" || (s.geoLayer === "chain" && !hasCustomIntel))
      q.set("layer", s.geoLayer);

    if (s.intelScope !== "tech") q.set("scope", s.intelScope);
    const defaultDeckForScope = s.intelScope === "global" ? "stress" : "chain";
    if (s.intelDeck !== defaultDeckForScope) q.set("deck", s.intelDeck);
    if (s.intelShock) q.set("shock", s.intelShock);
    if (s.dualShockB) q.set("shockB", s.dualShockB);
    if (s.byproductHostId) q.set("host", s.byproductHostId);
    if (s.byproductDropPct !== 25) q.set("hostDrop", String(s.byproductDropPct));
    if (s.ttsPhase !== 1) q.set("tts", String(s.ttsPhase));
    if (s.showHiddenChampions) q.set("champions", "1");
    if (s.selectedChampion) q.set("champion", s.selectedChampion);
    if (s.championShockId) q.set("cshock", s.championShockId);
    if (
      s.intelCountry !== "China" &&
      (s.intelDeck === "country" ||
        (s.intelDeck === "stress" && !s.intelShock))
    ) {
      q.set("intelCountry", s.intelCountry);
    }
    if (s.intelPlantFilter !== "all") q.set("plants", s.intelPlantFilter);
    if (s.intelTechFilter !== "all") q.set("techFilter", s.intelTechFilter);
    if (s.intelStageOrder !== "all")
      q.set("stageTier", String(s.intelStageOrder));
    if (!s.showShading) q.set("shading", "0");
    if (!s.showPlants) q.set("showPlants", "0");
    if (!s.showArcs) q.set("arcs", "0");
    if (s.showMaritime) q.set("maritime", "1");
    if (s.selectedChokepoint) q.set("strait", s.selectedChokepoint);
    if (!s.showCrmaCeiling) q.set("crma", "0");
    if (s.horizonMode === "pipeline-2030f") q.set("horizon", "2030f");
    if (
      s.intelDeck === "duel" ||
      s.duelCountryA !== "United States" ||
      s.duelCountryB !== "China"
    ) {
      if (s.duelCountryA !== "United States") q.set("duelA", s.duelCountryA);
      if (s.duelCountryB !== "China") q.set("duelB", s.duelCountryB);
    }
    if (s.showSitesOverlay) q.set("mrds", "1");
    if (s.showRouteOverlay) q.set("routeOverlay", "1");
    if (s.briefingId) {
      q.set("briefing", s.briefingId);
      if (s.briefingStep > 0) q.set("step", String(s.briefingStep));
    }

    if (s.geoLayer === "chain" && s.intelScope === "tech") {
      if (s.supplyStage !== activeDefaultStageId) q.set("stage", s.supplyStage);
      if (s.supplyChem !== "all") q.set("chainChem", s.supplyChem);
      if (s.supplyFacility) q.set("facility", s.supplyFacility);
    } else if (s.intelScope === "global" && s.supplyFacility) {
      q.set("facility", s.supplyFacility);
    }

    if (s.batteryReturn && s.view !== "compare") q.set("from", "battery");
    if (s.view === "compare" && s.compareMode === "battery") {
      if (s.material !== "nickel") q.set("material", s.material);
    } else if (s.intelScope === "tech") {
      if (
        (s.view !== "compare" && !hasCustomIntel) ||
        s.variant !== defaultVariant.id ||
        s.component !== defaultSelection.component ||
        s.material !== defaultSelection.material
      ) {
        q.set("variant", s.variant);
        q.set("component", s.component);
        q.set("material", s.material);
      }
      if (s.tonnageOpen) q.set("tonnage", "open");
      if (s.tonnageTab !== "countries") q.set("tonnageTab", s.tonnageTab);
    }
    if (s.compareMode !== "battery") {
      q.set("compareMode", s.compareMode);
      q.set("compareA", s.compareA);
      q.set("compareB", s.compareB);
      if (s.compareMaterialA) q.set("mapA", s.compareMaterialA);
      if (s.compareMaterialB) q.set("mapB", s.compareMaterialB);
    }
    if (s.batteryCapacity !== 75) q.set("capacity", String(s.batteryCapacity));
    if (s.batteryComponent !== "all")
      q.set("batteryComponent", s.batteryComponent);
    if (s.measure !== "production") q.set("measure", s.measure);
    if (s.country) q.set("country", s.country);
    if (s.site) q.set("site", s.site);
  }
  const url = `${location.pathname}${q.size ? `?${q}` : ""}`;
  if (url !== `${location.pathname}${location.search}`)
    history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
}
