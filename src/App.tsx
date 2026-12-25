import { TonnagePanel } from "./components/TonnagePanel";
import { RouteItinerary } from "./components/RouteItinerary";
import { UnifiedIntelDeck } from "./components/UnifiedIntelDeck";
import { GlobeSpatialHud } from "./components/GlobeSpatialHud";
import { IntelBriefingsBar } from "./components/IntelBriefingsBar";
import { RegionalRouteMap } from "./components/RegionalRouteMap";
import {
  CREATOR_NAME,
  COPYRIGHT_YEAR,
  REPO_URL,
  CONTACT_URL,
} from "./credits";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { feature } from "topojson-client";
import {
  Battery,
  Orbit,
  Cpu,
  Fan,
  Plane,
  ScanEye,
  Droplets,
  Magnet,
  Clock3,
  Server,
  Bot,
  Atom,
  Sun,
  Sprout,
  Crown,
  Search,
  BookOpen,
  Compass,
  ChevronRight,
  ArrowUpRight,
  Globe2,
  Map,
  ChartNoAxesColumn,
  Contrast,
  Share2,
  Info,
  Layers,
  SlidersHorizontal,
  X,
  Pause,
  Play,
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  canonicalCountry,
  data,
  materialById,
  preferredVariantSelection,
  variantById,
  countriesFor,
  measureNames,
  technologyCoverage,
} from "./data";
import { siteKind, siteKindLabel } from "./data/geography.mjs";
import { batteryModel, batteryRows } from "./data/battery.mjs";
import { isRegionalRoute, productRoutes } from "./data/routes";
import {
  arcsForStage,
  facilitiesForStage,
  stageById,
  stageCountryScores,
  subsegmentsForStage,
  supplyChainForTechnology,
  supplyChains,
} from "./data/supply-chains";
import {
  allAtlasArcs,
  allAtlasFacilities,
  compareTwoEconomies,
  COUNTRY_CENTROIDS,
  isPipelineFacility,
  isStalledFacility,
  resolveStressTestInput,
  runStressTest,
  TECHNOLOGY_META_BY_ID,
} from "./data/supply-chains/atlas";
import {
  HIDDEN_CHAMPIONS,
  MARITIME_CHOKEPOINTS,
} from "./data/intel-overlays";
import {
  runCompoundDualShock,
  runSingleCompanyShock,
  traceByproductCascade,
} from "./data/intel-overlays/domino";
import {
  guidedIntelBriefings,
  type IntelBriefing,
  type IntelBriefingStep,
} from "./data/supply-chains/briefings";
import type { SupplyChainMapOverlay } from "./components/Globe";
import type { GlobeArcLine, GlobeFacilityPoint } from "./components/GlobeRoutes";
import {
  askRagAnalyst,
  type RagAction,
  type RagExchange,
} from "./data/ragEngine";
import { initialState, reducer, writeUrl } from "./state";
import type { Action, State } from "./state";
import type { Measure, View } from "./types";
import { WorldMap } from "./components/WorldMap";
import type { Countries } from "./components/WorldMap";
import { Inspector } from "./components/Inspector";
import { Statistics } from "./components/Statistics";
import {
  Modal,
  SourceDrawer,
  UsedInDialog,
  SitesDialog,
} from "./components/Dialogs";
const Globe = lazy(() =>
  import("./components/Globe").then(({ Globe }) => ({ default: Globe })),
);
const Compare = lazy(() =>
  import("./components/Compare").then(({ Compare }) => ({ default: Compare })),
);
const AskDialog = lazy(() =>
  import("./components/AskDialog").then(({ AskDialog }) => ({
    default: AskDialog,
  })),
);
const TractionMotorExplainer = lazy(() =>
  import("./components/TractionMotorExplainer").then(
    ({ TractionMotorExplainer }) => ({ default: TractionMotorExplainer }),
  ),
);
const CreditsDialog = lazy(() =>
  import("./components/CreditsDialog").then(({ CreditsDialog }) => ({
    default: CreditsDialog,
  })),
);
const CommandPalette = lazy(() =>
  import("./components/CommandPalette").then(({ CommandPalette }) => ({
    default: CommandPalette,
  })),
);
const BoardroomBrief = lazy(() =>
  import("./components/BoardroomBrief").then(({ BoardroomBrief }) => ({
    default: BoardroomBrief,
  })),
);
const icons: Record<string, LucideIcon> = {
  Battery,
  Orbit,
  Cpu,
  Fan,
  Plane,
  ScanEye,
  Droplets,
  Magnet,
  Clock3,
  Server,
  Bot,
  Atom,
  Sun,
  Sprout,
};
const batteryMaterialIds = new Set(batteryRows(1).map((row) => row.material));
const noSites: typeof data.sites = [];
const tours = [
  {
    title: "Start with a technology",
    body: "Choose a product to see a sourced example of its stages around the world.",
  },
  {
    title: "Look inside the component",
    body: "The cathode has its own material system. Select a diagram layer or a component tab to inspect it.",
  },
  {
    title: "Follow a material",
    body: "Nickel participates in charge storage in this NMC cathode. Its sites, statistics and uses are now coordinated.",
  },
  {
    title: "Explore its geography",
    body: "Country production stays at country scale. Select a country to inspect its 2025 estimate, units and source notes.",
  },
  {
    title: "Compare an alternative",
    body: "Compare NMC811 and LFP at the same capacity. Select a component or material, inspect its country context, then export the evidence.",
  },
  {
    title: "Check the evidence",
    body: "Open the source drawer to see publishers, source dates, reporting periods, reuse terms and coverage limits.",
  },
];
export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const globeVisible = state.view === "surface" || state.view === "both";
  const [globeOpened, setGlobeOpened] = useState(globeVisible);
  const urlInitialized = useRef(false);
  const restoringUrl = useRef(false);
  const [world, setWorld] = useState<Countries | null>(null);
  const [geoError, setGeoError] = useState(false);
  const [dialog, setDialog] = useState<
    | null
    | "search"
    | "ask"
    | "sources"
    | "used"
    | "sites"
    | "credits"
    | "motor"
    | "boardroom"
  >(null);
  const askTrigger = useRef<HTMLButtonElement>(null);
  const motorTrigger = useRef<HTMLButtonElement>(null);
  const motorReturnFocus = useRef<HTMLElement | null>(null);
  const materialHeading = useRef<HTMLHeadingElement>(null);
  const [focusStop, setFocusStop] = useState<{
    index: number;
    lat: number;
    lon: number;
    key: number;
  } | null>(null);
  const [askHistory, setAskHistory] = useState<RagExchange[]>([]);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [searchKind, setSearchKind] = useState<
    "all" | "material" | "country" | "technology"
  >("all");
  const [searchInitial, setSearchInitial] = useState("");
  const [display, setDisplay] = useState(false);
  const [recordType, setRecordType] = useState("all");
  const [chainSubsegment, setChainSubsegment] = useState<string | null>(null);
  const [briefingsOpen, setBriefingsOpen] = useState(() =>
    Boolean(state.briefingId),
  );
  const [cinemaMode, setCinemaMode] = useState(false);
  const [hudPopover, setHudPopover] = useState<null | "layers" | "shock">(null);
  const [tour, setTour] = useState<number | null>(null);
  const [tourPaused, setTourPaused] = useState(false);
  const [notice, setNotice] = useState("");
  const patch = (p: Partial<State>) => dispatch({ type: "patch", patch: p });
  const { tech, variant } = variantById[state.variant];
  const m = materialById[state.material];
  const isComparing = state.view === "compare";
  const isGlobal = state.intelScope === "global";
  const hasEarthView = ["surface", "both", "map"].includes(state.view);
  const activeSupplyChain = supplyChainForTechnology(tech.id);
  const chainMode =
    hasEarthView &&
    state.geoLayer === "chain" &&
    (isGlobal || Boolean(activeSupplyChain));
  const activeStress = useMemo(
    () => resolveStressTestInput(state.intelShock),
    [state.intelShock],
  );
  const activeDualShock = useMemo(
    () =>
      state.intelShock && state.dualShockB
        ? runCompoundDualShock(state.intelShock, state.dualShockB)
        : null,
    [state.intelShock, state.dualShockB],
  );
  const activeChampionShock = useMemo(
    () =>
      state.championShockId
        ? runSingleCompanyShock(state.championShockId)
        : null,
    [state.championShockId],
  );
  const activeByproductTrace = useMemo(
    () =>
      state.byproductHostId
        ? traceByproductCascade(state.byproductHostId, state.byproductDropPct)
        : null,
    [state.byproductHostId, state.byproductDropPct],
  );
  const totalTechs = supplyChains.length;
  const totalStages = totalTechs * 6;
  const totalFacilities = useMemo(() => allAtlasFacilities().length, []);
  const totalArcs = useMemo(() => allAtlasArcs().length, []);
  const totalBriefings = useMemo(() => guidedIntelBriefings().length, []);
  const activeDuel = useMemo(
    () =>
      chainMode &&
      state.intelDeck === "duel" &&
      !activeStress &&
      !activeChampionShock
        ? compareTwoEconomies(state.duelCountryA, state.duelCountryB)
        : null,
    [
      chainMode,
      state.intelDeck,
      activeStress,
      activeChampionShock,
      state.duelCountryA,
      state.duelCountryB,
    ],
  );
  const route =
    hasEarthView &&
    (state.geoLayer === "routes" || (chainMode && state.showRouteOverlay))
      ? productRoutes[state.variant]
      : undefined;
  const routeOnlyMode = hasEarthView && state.geoLayer === "routes";
  const regionalRoute =
    routeOnlyMode && route && isRegionalRoute(route) ? route : undefined;
  const supplyChainOverlay = useMemo<SupplyChainMapOverlay | undefined>(() => {
    if (!chainMode) return undefined;
    const onFacility = (atlasKey: string) =>
      patch({
        supplyFacility: state.supplyFacility === atlasKey ? null : atlasKey,
        country: null,
        autoRotate: false,
      });
    const onChokepoint = (cpId: string | null) =>
      patch({
        selectedChokepoint: cpId,
        showMaritime: true,
        showArcs: true,
        autoRotate: false,
      });
    const onChampion = (champId: string | null) =>
      patch({
        selectedChampion: champId,
        showHiddenChampions: true,
        supplyFacility: null,
        country: null,
        autoRotate: false,
      });
    const sharedOverlayProps = {
      showMaritime: state.showMaritime,
      chokepoints: MARITIME_CHOKEPOINTS,
      selectedChokepoint: state.selectedChokepoint,
      onChokepoint,
      showHiddenChampions:
        state.showHiddenChampions || Boolean(activeChampionShock),
      champions: HIDDEN_CHAMPIONS,
      selectedChampion: state.selectedChampion,
      championShockId: state.championShockId,
      onChampion,
    };

    // Mode 0A: Single-Company Hidden Champion Shock Cascade on ONE 3D Earth
    if (activeChampionShock) {
      const downstreamPoints: GlobeFacilityPoint[] =
        activeChampionShock.downstreamFacilities.map((f) => ({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: isStalledFacility(f.facilityState) ? "#ff846b" : "#f2b857",
          role: isStalledFacility(f.facilityState) ? "stalled" : "alternative",
        }));
      const cascadeArcs: GlobeArcLine[] =
        activeChampionShock.downstreamArcs.map((a) => ({
          atlasKey: `${a.technologyId}:${a.id}`,
          arc: a,
          color: "#f2957a",
        }));
      return {
        mode: "champion-shock",
        accent: "#e66f58",
        showShading: state.showShading,
        showPlants: state.showPlants,
        showArcs: state.showArcs,
        ...sharedOverlayProps,
        shockSummaryLabel: `Single-Company Chokepoint: ${activeChampionShock.champion.company}`,
        facilities: downstreamPoints,
        arcs: cascadeArcs,
        countryScores: new globalThis.Map(),
        countryRoles: activeChampionShock.countryRoles,
        selectedFacility: state.supplyFacility,
        focusCenter: activeChampionShock.focusCenter,
        onFacility,
      };
    }

    // Mode 0B: Economy Duel Overlay (Compare 2 Economies in contrasting Cyan vs. Coral on ONE Earth)
    if (activeDuel) {
      const seenFacKeys = new Set<string>();
      const duelFacilities: GlobeFacilityPoint[] = [];
      for (const f of activeDuel.facilitiesA) {
        seenFacKeys.add(f.atlasKey);
        const stalled = isStalledFacility(f.facilityState);
        duelFacilities.push({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: stalled ? "#ff846b" : "#4cc9f0",
          role: stalled ? "stalled" : "tech",
        });
      }
      for (const f of activeDuel.facilitiesB) {
        if (seenFacKeys.has(f.atlasKey)) continue;
        const stalled = isStalledFacility(f.facilityState);
        duelFacilities.push({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: stalled ? "#ff846b" : "#f4845f",
          role: stalled ? "stalled" : "tech",
        });
      }
      const duelArcs: GlobeArcLine[] = activeDuel.linkingArcs.map((a) => ({
        atlasKey: `${a.technologyId}:${a.id}`,
        arc: a,
        color: "#a7d5e8",
      }));
      return {
        mode: "duel",
        accent: "#4cc9f0",
        showShading: state.showShading,
        showPlants: state.showPlants,
        showArcs: state.showArcs,
        ...sharedOverlayProps,
        facilities: duelFacilities,
        arcs: duelArcs,
        countryScores: new globalThis.Map(),
        duelCountryRoles: activeDuel.duelCountryRoles,
        duelLabels: {
          countryA: activeDuel.countryA,
          countryB: activeDuel.countryB,
        },
        selectedFacility: state.supplyFacility,
        focusCenter: activeDuel.focusCenter,
        onFacility,
      };
    }

    // Mode 1: Active Stress-Test Shock Overlay (Single Shock OR Compound Dual-Shock!)
    if (activeDualShock) {
      const disruptedPoints: GlobeFacilityPoint[] =
        activeDualShock.combinedInCountryFacilities.map((f) => ({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: "#ff7a63",
          role: "disrupted",
        }));
      const altOperating: GlobeFacilityPoint[] =
        activeDualShock.survivingOperating.map((f) => ({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: "#72dc9f",
          role: "alternative",
        }));
      const altPipeline: GlobeFacilityPoint[] =
        activeDualShock.survivingPipeline.map((f) => ({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: "#e6be68",
          role: "alternative",
        }));
      const altStalled: GlobeFacilityPoint[] =
        activeDualShock.survivingStalled.map((f) => ({
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: "#ff846b",
          role: "stalled",
        }));
      const stressArcs: GlobeArcLine[] =
        activeDualShock.combinedAffectedArcs.map((a) => ({
          atlasKey: `${a.technologyId}:${a.id}`,
          arc: a,
          color: "#f2957a",
        }));
      return {
        mode: "stress",
        chain: activeSupplyChain,
        accent: "#e66f58",
        showShading: state.showShading,
        showPlants: state.showPlants,
        showArcs: state.showArcs,
        ...sharedOverlayProps,
        shockSummaryLabel: `Dual-Shock: ${activeDualShock.resultA.country} + ${activeDualShock.resultB.country}`,
        facilities: [
          ...altOperating,
          ...altPipeline,
          ...altStalled,
          ...disruptedPoints,
        ],
        arcs: stressArcs,
        countryScores: new globalThis.Map(),
        countryRoles: activeDualShock.countryRoles,
        selectedFacility: state.supplyFacility,
        focusCenter: activeDualShock.focusCenter,
        onFacility,
      };
    }

    if (activeStress) {
      const scopeFilter = (techId: string) =>
        isGlobal
          ? state.intelTechFilter === "all" || state.intelTechFilter === techId
          : techId === tech.id;
      const disruptedPoints: GlobeFacilityPoint[] =
        activeStress.inCountryFacilities
          .filter((f) => scopeFilter(f.technologyId))
          .map((f) => ({
            atlasKey: f.atlasKey,
            facility: f,
            stageName: `S${f.stageOrder} · ${f.stageShortName}`,
            techShortLabel: f.techShortLabel,
            color: "#ff7a63",
            role: "disrupted",
          }));
      const altOperating: GlobeFacilityPoint[] =
        activeStress.exCountryAlternatives.operating
          .filter((f) => scopeFilter(f.technologyId))
          .map((f) => ({
            atlasKey: f.atlasKey,
            facility: f,
            stageName: `S${f.stageOrder} · ${f.stageShortName}`,
            techShortLabel: f.techShortLabel,
            color: "#72dc9f",
            role: "alternative",
          }));
      const altPipeline: GlobeFacilityPoint[] =
        activeStress.exCountryAlternatives.pipeline
          .filter((f) => scopeFilter(f.technologyId))
          .map((f) => ({
            atlasKey: f.atlasKey,
            facility: f,
            stageName: `S${f.stageOrder} · ${f.stageShortName}`,
            techShortLabel: f.techShortLabel,
            color: "#e6be68",
            role: "alternative",
          }));
      const altStalled: GlobeFacilityPoint[] =
        activeStress.exCountryAlternatives.stalled
          .filter((f) => scopeFilter(f.technologyId))
          .map((f) => ({
            atlasKey: f.atlasKey,
            facility: f,
            stageName: `S${f.stageOrder} · ${f.stageShortName}`,
            techShortLabel: f.techShortLabel,
            color: "#ff846b",
            role: "stalled",
          }));
      const stressArcs: GlobeArcLine[] = activeStress.affectedArcs
        .filter((a) => scopeFilter(a.technologyId))
        .map((a) => ({
          atlasKey: `${a.technologyId}:${a.id}`,
          arc: a,
          color: "#f2957a",
        }));
      const focusCenter =
        COUNTRY_CENTROIDS[activeStress.country] ??
        (activeStress.inCountryFacilities[0]
          ? [
              activeStress.inCountryFacilities[0].lon,
              activeStress.inCountryFacilities[0].lat,
            ]
          : ([104.2, 35.8] as [number, number]));
      return {
        mode: "stress",
        chain: activeSupplyChain,
        accent: "#e66f58",
        showShading: state.showShading,
        showPlants: state.showPlants,
        showArcs: state.showArcs,
        ...sharedOverlayProps,
        facilities: [
          ...altOperating,
          ...altPipeline,
          ...altStalled,
          ...disruptedPoints,
        ],
        arcs: stressArcs,
        countryScores: new globalThis.Map(),
        countryRoles: activeStress.countryRoles,
        selectedFacility: state.supplyFacility,
        focusCenter,
        onFacility,
      };
    }

    // Mode 2: Global All-12-Technologies Intelligence Overlay
    if (isGlobal) {
      const facs = allAtlasFacilities().filter((f) => {
        if (
          state.intelTechFilter !== "all" &&
          f.technologyId !== state.intelTechFilter
        )
          return false;
        if (
          state.intelPlantFilter === "operating" &&
          f.facilityState !== "operating"
        )
          return false;
        if (
          state.intelPlantFilter === "pipeline" &&
          !isPipelineFacility(f.facilityState)
        )
          return false;
        if (
          state.intelPlantFilter === "stalled" &&
          !isStalledFacility(f.facilityState)
        )
          return false;
        if (
          state.intelStageOrder !== "all" &&
          f.stageOrder !== state.intelStageOrder
        )
          return false;
        return true;
      });
      const plantCountByCountry = new globalThis.Map<string, number>();
      const points: GlobeFacilityPoint[] = facs.map((f) => {
        const c = canonicalCountry(f.country);
        plantCountByCountry.set(c, (plantCountByCountry.get(c) ?? 0) + 1);
        const stalled = isStalledFacility(f.facilityState);
        return {
          atlasKey: f.atlasKey,
          facility: f,
          stageName: `S${f.stageOrder} · ${f.stageShortName}`,
          techShortLabel: f.techShortLabel,
          color: stalled ? "#ff846b" : f.techAccent,
          role: stalled ? "stalled" : "tech",
        };
      });
      const arcs: GlobeArcLine[] = allAtlasArcs()
        .filter(
          (a) =>
            state.intelTechFilter === "all" ||
            a.technologyId === state.intelTechFilter,
        )
        .map((a) => ({
          atlasKey: `${a.technologyId}:${a.id}`,
          arc: a,
          color: a.techAccent,
        }));
      return {
        mode: "global",
        accent: "#72d6a3",
        showShading: state.showShading,
        showPlants: state.showPlants,
        showArcs: state.showArcs,
        ...sharedOverlayProps,
        facilities: points,
        arcs,
        countryScores: new globalThis.Map(),
        plantCountByCountry,
        legendSummary: `${points.length} plants · ${arcs.length} trade corridors`,
        selectedFacility: state.supplyFacility,
        onFacility,
      };
    }

    // Mode 3: Single-Technology 6-Stage Supply-Chain Explorer
    if (!activeSupplyChain) return undefined;
    const stage = stageById(activeSupplyChain, state.supplyStage);
    const subs = subsegmentsForStage(stage, state.supplyChem);
    const activeSub = subs.find((s) => s.id === chainSubsegment) ?? subs[0];
    const techMeta = TECHNOLOGY_META_BY_ID[activeSupplyChain.technologyId];
    const stageFacs = facilitiesForStage(
      activeSupplyChain,
      stage.id,
      state.supplyChem,
    ).map<GlobeFacilityPoint>((f) => {
      const stalled = isStalledFacility(f.facilityState);
      return {
        atlasKey: `${activeSupplyChain.technologyId}:${f.id}`,
        facility: f,
        stageName: stage.name,
        techShortLabel: techMeta?.shortLabel ?? activeSupplyChain.technologyId,
        color: stalled ? "#ff846b" : stage.accent,
        role: stalled ? "stalled" : "tech",
      };
    });
    const stageArcs = arcsForStage(
      activeSupplyChain,
      stage.id,
      state.supplyChem,
    ).map<GlobeArcLine>((a) => ({
      atlasKey: `${activeSupplyChain.technologyId}:${a.id}`,
      arc: a,
      color: stage.accent,
    }));
    return {
      mode: "tech-stage",
      chain: activeSupplyChain,
      stage,
      accent: stage.accent,
      showShading: state.showShading,
      showPlants: state.showPlants,
      showArcs: state.showArcs,
      ...sharedOverlayProps,
      facilities: stageFacs,
      arcs: stageArcs,
      countryScores: stageCountryScores(
        activeSupplyChain,
        stage.id,
        state.supplyChem,
        chainSubsegment,
      ),
      subsegmentKey: chainSubsegment ?? "all",
      activeSubsegmentLabel: activeSub?.label,
      selectedFacility: state.supplyFacility,
      onFacility,
      onStage: (stageId) =>
        patch({
          supplyStage: stageId,
          supplyFacility: null,
          autoRotate: false,
        }),
    };
  }, [
    chainMode,
    activeChampionShock,
    activeDualShock,
    activeDuel,
    activeStress,
    isGlobal,
    activeSupplyChain,
    tech.id,
    state.supplyStage,
    state.supplyChem,
    state.supplyFacility,
    state.intelTechFilter,
    state.intelPlantFilter,
    state.intelStageOrder,
    state.showShading,
    state.showPlants,
    state.showArcs,
    state.showMaritime,
    state.selectedChokepoint,
    state.showHiddenChampions,
    state.selectedChampion,
    state.championShockId,
    chainSubsegment,
  ]);
  const initialBriefingApplied = useRef(false);
  useEffect(() => {
    if (initialBriefingApplied.current) return;
    initialBriefingApplied.current = true;
    if (!state.briefingId) return;
    const b = guidedIntelBriefings().find((item) => item.id === state.briefingId);
    if (!b) return;
    const step = b.steps[Math.max(0, Math.min(b.steps.length - 1, state.briefingStep))];
    if (!step) return;
    patch({ ...step.statePatch, briefingId: b.id, briefingStep: state.briefingStep, autoRotate: false });
    setFocusStop({ index: state.briefingStep, lat: step.focus.lat, lon: step.focus.lon, key: Date.now() });
  }, []);
  useEffect(() => {
    setChainSubsegment(null);
  }, [state.supplyStage, state.supplyChem, tech.id]);
  const hasMaterialRelationship = variant.components
    .find((component) => component.id === state.component)
    ?.materials.some((relationship) => relationship.material === m.id);
  useEffect(() => {
    fetch("/data/world.json")
      .then((r) => {
        if (!r.ok) throw Error("geography");
        return r.json();
      })
      .then((top) =>
        setWorld(feature(top, top.objects.countries) as unknown as Countries),
      )
      .catch(() => setGeoError(true));
  }, []);
  useEffect(() => {
    if (restoringUrl.current) {
      restoringUrl.current = false;
      return;
    }
    writeUrl(state, urlInitialized.current ? "push" : "replace");
    urlInitialized.current = true;
  }, [state]);
  useEffect(() => {
    const restore = () => {
      restoringUrl.current = true;
      dispatch({ type: "restore", state: initialState() });
      setDialog((open) => (open === "motor" ? null : open));
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (window.matchMedia("(max-width: 900px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
  }, [state.view]);
  useEffect(() => {
    if (globeVisible) setGlobeOpened(true);
  }, [globeVisible]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog === "motor") return;
        setSearchKind("all");
        setSearchInitial("");
        setDialog("search");
        return;
      }
      if (dialog !== null || e.metaKey || e.ctrlKey || e.altKey) return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(targetEl.tagName) ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "escape") {
        if (hudPopover) setHudPopover(null);
        else if (cinemaMode) setCinemaMode(false);
        return;
      }
      if (state.view === "compare") return;
      if (key >= "1" && key <= "6" && activeSupplyChain && !isGlobal) {
        const nextStage = activeSupplyChain.stages[Number(key) - 1];
        if (nextStage) {
          patch({
            geoLayer: "chain",
            supplyStage: nextStage.id,
            supplyFacility: null,
            autoRotate: false,
          });
        }
        return;
      }
      if (key === "g") {
        patch({
          geoLayer: "chain",
          intelScope: isGlobal ? "tech" : "global",
          intelDeck: isGlobal ? "chain" : "plants",
          supplyFacility: null,
          autoRotate: false,
        });
      } else if (key === "b") {
        view(state.view === "both" ? "surface" : "both");
      } else if (key === "c") {
        setCinemaMode((v) => !v);
      } else if (key === "s") {
        setHudPopover((prev) => (prev === "shock" ? null : "shock"));
      } else if (key === "l") {
        setHudPopover((prev) => (prev === "layers" ? null : "layers"));
      } else if (key === "m") {
        patch({
          geoLayer: "chain",
          showMaritime: !state.showMaritime,
          selectedChokepoint: state.showMaritime
            ? null
            : state.selectedChokepoint,
          showArcs: true,
          autoRotate: false,
        });
      } else if (key === "h") {
        patch({
          geoLayer: "chain",
          showHiddenChampions: !state.showHiddenChampions,
          selectedChampion: state.showHiddenChampions
            ? null
            : state.selectedChampion,
          autoRotate: false,
        });
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [
    dialog,
    hudPopover,
    cinemaMode,
    state.view,
    state.showMaritime,
    state.selectedChokepoint,
    state.showHiddenChampions,
    state.selectedChampion,
    activeSupplyChain,
    isGlobal,
  ]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 3500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  useEffect(() => {
    const comparing = state.view === "compare";
    const isBatteryStudy = comparing && state.compareMode === "battery";
    const title = activeChampionShock
      ? `${activeChampionShock.champion.company} Single-Company Shock — Material Earth`
      : activeDualShock
        ? `${activeDualShock.resultA.country} + ${activeDualShock.resultB.country} Dual-Shock — Material Earth`
        : activeDuel
          ? `${activeDuel.countryA} vs. ${activeDuel.countryB} Economy Duel — Material Earth`
          : activeStress
            ? `${activeStress.preset?.shortLabel ?? activeStress.country} Stress-Test — Material Earth`
            : isGlobal && chainMode
              ? `All ${totalTechs} Technologies · Global Intelligence Earth — Material Earth`
              : isBatteryStudy
                ? "NMC811 vs LFP battery materials — Material Earth"
                : comparing
                  ? "Technology and material comparisons — Material Earth"
                  : chainMode && activeSupplyChain
                    ? `${activeSupplyChain.title} — Material Earth`
                    : routeOnlyMode
                      ? `${variant.name} routes — Material Earth`
                      : `${m.name}${hasMaterialRelationship ? ` in ${tech.name}` : ""} — Material Earth`;
    const description = activeStress
      ? `Chokepoint stress-test overlay on the 3D Earth across all ${totalTechs} technologies and ${totalFacilities} verified facilities.`
      : isGlobal && chainMode
        ? `All ${totalTechs} technologies, ${totalStages} supply-chain stages, ${totalFacilities} verified facilities, and ${HIDDEN_CHAMPIONS.length} Hidden Champions unified on one interactive 3D Earth.`
        : isBatteryStudy
          ? "Compare NMC811 and LFP at the same battery capacity, then trace the materials into sourced global production data."
          : comparing
            ? "Compare technology designs and their materials using sourced relationships and country statistics."
            : chainMode && activeSupplyChain
              ? `${activeSupplyChain.subtitle}`
              : routeOnlyMode
                ? "Explore selected product stages on an interactive globe, with linked sources for each example."
                : `Explore ${m.name}${hasMaterialRelationship ? ` in ${tech.name}` : ""}, with sourced material relationships, geographic records, and available country statistics.`;
    document.title = title;
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.setAttribute("content", description);
  }, [
    activeChampionShock,
    activeDualShock,
    activeDuel,
    activeStress,
    activeSupplyChain,
    chainMode,
    hasMaterialRelationship,
    isGlobal,
    m.name,
    routeOnlyMode,
    state.compareMode,
    state.view,
    tech.name,
    totalFacilities,
    totalStages,
    totalTechs,
    variant.name,
  ]);
  const source = (ids: string[] = []) => {
    setSourceIds(ids);
    setDialog("sources");
  };
  const search = (kind: typeof searchKind = "all", initial = "") => {
    setSearchKind(kind);
    setSearchInitial(initial);
    setDialog("search");
  };
  const sites = useMemo(
    () =>
      data.sites.filter(
        (site) =>
          site.materials.includes(m.id) &&
          (recordType === "all" || site.type === recordType),
      ),
    [m.id, recordType],
  );
  const countryRows = useMemo(
    () => countriesFor(m.id, state.measure),
    [m.id, state.measure],
  );
  const siteKinds = useMemo(
    () => [...new Set(sites.map((site) => siteKind(site.type)))],
    [sites],
  );
  const batteryRow = batteryRows(state.batteryCapacity).find(
    (row) => row.material === state.material,
  );
  const returnBatteryComponent =
    ["separator", "electrolyte"].includes(state.batteryComponent) &&
    state.component === state.batteryComponent
      ? state.batteryComponent
      : batteryRow
        ? state.batteryComponent === "all" &&
          batteryRow.component !== "collectors"
          ? "all"
          : batteryRow.component
        : state.batteryComponent;
  const view = (v: View) => {
    patch({ view: v, autoRotate: false });
    document
      .querySelector(".explorer.chain-explorer")
      ?.scrollTo({ top: 0, behavior: "instant" });
  };
  const selectProduct = (id: string) => {
    dispatch({ type: "variant", id });
    if (window.matchMedia("(max-width: 900px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
  };
  const selectSite = (id: string) => {
    const site = data.sites.find((item) => item.id === id);
    if (site && recordType !== "all" && recordType !== site.type)
      setRecordType("all");
    dispatch({ type: "site", id });
  };
  const selectSearchResult = (...actions: Action[]) => {
    for (const action of actions) {
      if (action.type === "site") selectSite(action.id);
      else dispatch(action);
    }
    if (
      state.view === "compare" ||
      (state.view === "statistics" &&
        actions.some((action) => action.type === "site"))
    )
      view("surface");
  };
  const jumpToStageOnEarth = (
    _technologyId: string,
    variantId: string,
    stageId: string,
    facilityId: string | null = null,
  ) => {
    const entry = variantById[variantId];
    const preferred = entry ? preferredVariantSelection(entry.variant) : null;
    patch({
      view: state.view === "both" || state.view === "map" ? state.view : "surface",
      geoLayer: "chain",
      intelScope: "tech",
      intelDeck: "chain",
      intelShock: null,
      dualShockB: null,
      championShockId: null,
      variant: entry ? entry.variant.id : state.variant,
      component: preferred?.component ?? state.component,
      material: preferred?.material ?? state.material,
      measure: preferred?.measure ?? state.measure,
      supplyStage: stageId,
      supplyChem: "all",
      supplyFacility: facilityId,
      country: null,
      site: null,
      batteryReturn: false,
      autoRotate: false,
    });
    window.scrollTo({ top: 0, behavior: "instant" });
    document
      .querySelector(".explorer")
      ?.scrollTo({ top: 0, behavior: "instant" });
  };
  const applyBriefingStep = (
    briefing: IntelBriefing,
    step: IntelBriefingStep,
    index: number,
  ) => {
    setBriefingsOpen(true);
    patch({
      ...step.statePatch,
      briefingId: briefing.id,
      briefingStep: index,
      autoRotate: false,
    });
    setFocusStop({
      index,
      lat: step.focus.lat,
      lon: step.focus.lon,
      key: Date.now(),
    });
  };
  const openBriefings = () => {
    if (briefingsOpen || state.briefingId) {
      setBriefingsOpen(false);
      patch({ briefingId: null, briefingStep: 0 });
      return;
    }
    const first = guidedIntelBriefings()[0];
    applyBriefingStep(first, first.steps[0], 0);
  };
  useEffect(() => {
    setFocusStop(null);
  }, [state.variant, state.geoLayer]);
  const openMotor = (trigger?: HTMLElement | null) => {
    motorReturnFocus.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setDialog("motor");
  };
  const guide = (id: string) => {
    setDialog(null);
    if (id === "motor") {
      dispatch({ type: "variant", id: "ndfeb" });
      if (state.view === "compare" || state.view === "statistics")
        view("surface");
      openMotor();
      return;
    }
    if (id === "blade") {
      dispatch({ type: "variant", id: "cmsx4" });
      dispatch({ type: "material", id: "rhenium" });
      view("surface");
    }
    if (id === "battery-chain") {
      patch({
        variant: "nmc",
        component: "cathode",
        material: "lithium",
        view: state.view === "both" || state.view === "map" ? state.view : "surface",
        geoLayer: "chain",
        supplyStage: "raw-extraction",
        supplyChem: "all",
        supplyFacility: null,
        country: null,
        site: null,
        batteryReturn: false,
        autoRotate: false,
      });
      return;
    }
    if (id === "battery")
      patch({
        view: "compare",
        compareMode: "battery",
        geoLayer: "sites",
        compareA: "nmc",
        compareB: "lfp",
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        country: null,
        site: null,
        measure: "production",
        batteryComponent: "all",
        batteryReturn: false,
        autoRotate: false,
      });
    if (id === "power") {
      dispatch({ type: "variant", id: "silicon-power" });
      patch({
        view: "compare",
        compareMode: "variants",
        compareA: "silicon-power",
        compareB: "sic-power",
        autoRotate: false,
      });
    }
    if (id === "germanium") {
      dispatch({ type: "material", id: "germanium" });
      if (state.view === "compare") view("surface");
      setDialog("used");
    }
  };
  const tourStep = (n: number) => {
    setTour(n);
    setTourPaused(false);
    setDialog(null);
    if (n === 0 || n === 1)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "lithium",
        view: "surface",
        geoLayer: n === 0 ? "routes" : "sites",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 2)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        view: "surface",
        geoLayer: "sites",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 3)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        view: "statistics",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 4) guide("battery");
    if (n === 5) source([batteryModel.source.id, "mcs", "doe", "mrds"]);
  };
  const share = async () => {
    writeUrl(state);
    try {
      await navigator.clipboard.writeText(location.href);
      setNotice("Exploration link copied");
    } catch {
      setNotice(
        "Your current exploration is saved in the address bar. Copy the URL to share.",
      );
    }
  };
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Material Earth home">
          <span className="brand-orbit">
            <Orbit size={35} strokeWidth={1} />
            <i />
          </span>
          <span>Material Earth</span>
        </a>
        <nav className="primary-nav" aria-label="Primary">
          <button
            className={!isComparing ? "active" : ""}
            onClick={() => view("surface")}
          >
            Explore
          </button>
          <button
            className={isComparing ? "active" : ""}
            onClick={() =>
              state.compareMode === "battery"
                ? guide("battery")
                : view("compare")
            }
          >
            Compare
          </button>
        </nav>
        <div className="header-actions">
          <button
            ref={askTrigger}
            className="header-button ask-trigger"
            aria-label="Ask Material Earth"
            aria-haspopup="dialog"
            onClick={() => setDialog("ask")}
          >
            <MessageCircle size={17} aria-hidden="true" />
            <span>Ask</span>
          </button>
          <button
            className="search-trigger"
            aria-label="Command palette: ask or search all records"
            onClick={() => search()}
          >
            <Search size={15} />
            <span>
              Ask or search {totalFacilities} plants, {HIDDEN_CHAMPIONS.length}{" "}
              champions, shocks…
            </span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="header-button"
            aria-label="Sources"
            onClick={() => source()}
          >
            <BookOpen size={17} />
            <span>Sources</span>
          </button>
          <button
            className="header-button tour-trigger"
            aria-label="Guided tour"
            onClick={() => tourStep(0)}
          >
            <Compass size={17} />
            <span>Guided tour</span>
          </button>
          <button
            className="icon-button share"
            aria-label="Share this exploration"
            onClick={share}
          >
            <Share2 size={17} />
          </button>
        </div>
      </header>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {isComparing
          ? state.compareMode === "battery"
            ? "Battery comparison: NMC811 and LFP at " +
              state.batteryCapacity +
              " kilowatt-hours"
            : "Comparison view"
          : isGlobal
            ? `Global ${totalTechs}-technology intelligence Earth · ${state.intelDeck} deck`
            : tech.name +
              ", " +
              m.name +
              ", " +
              measureNames[state.measure] +
              ", " +
              state.view +
              " view"}
      </div>
      <div
        className={`workspace ${isComparing ? "comparing" : ""}${cinemaMode && !isComparing ? " cinema-mode" : ""}`}
      >
        <aside className="technology-rail">
          <div className="rail-label">Choose scope or technology</div>
          <nav className="technology-list" aria-label="Technology catalogue">
            <button
              type="button"
              className={`rail-global-item${isGlobal ? " active" : ""}`}
              aria-pressed={isGlobal}
              onClick={() =>
                patch({
                  view: state.view === "both" || state.view === "map" ? state.view : "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: state.intelDeck === "chain" ? "plants" : state.intelDeck,
                  supplyFacility: null,
                  autoRotate: false,
                })
              }
            >
              <Globe2 size={21} strokeWidth={1.5} />
              <span>
                <b>
                  All {totalTechs} Techs
                  <span className="rail-atlas-tag global-tag">GLOBAL</span>
                </b>
                <small>
                  {totalFacilities} plants · {totalArcs} arcs
                </small>
              </span>
              <ChevronRight size={14} />
            </button>
            {data.technologies.map((t) => {
              const Icon = icons[t.icon];
              const coverage = technologyCoverage(t);
              const techChain = supplyChainForTechnology(t.id);
              const plantCount = techChain?.facilities.length ?? 0;
              const isTechActive = !isGlobal && tech.id === t.id;
              return (
                <button
                  key={t.id}
                  className={`rail-tech-item${isTechActive ? " active" : ""}`}
                  aria-pressed={isTechActive}
                  title={`${t.name} · ${plantCount} verified facilities · ${coverage.label}`}
                  onClick={() => selectProduct(t.variants[0].id)}
                >
                  <Icon size={17} strokeWidth={1.5} />
                  <span className="rail-tech-label">{t.name}</span>
                  {plantCount > 0 && (
                    <em className="rail-tech-count">{plantCount}</em>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="guided-nav">
            <div className="rail-label">Guided intelligence</div>
            <button
              className="guided-motor-trigger"
              onClick={() => {
                const first = guidedIntelBriefings()[0];
                applyBriefingStep(first, first.steps[0], 0);
              }}
            >
              <GraduationCap size={18} />
              Guided intel briefings
              <span className="guided-badge">{totalBriefings} STORIES</span>
            </button>
            <button
              className="guided-motor-trigger"
              onClick={() =>
                patch({
                  view: state.view === "both" || state.view === "map" ? state.view : "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "champions",
                  showHiddenChampions: true,
                  intelShock: null,
                  dualShockB: null,
                  championShockId: null,
                  autoRotate: false,
                })
              }
            >
              <Crown size={18} />
              Hidden champions
              <span className="guided-badge">{HIDDEN_CHAMPIONS.length} PINS</span>
            </button>
            <button
              className="guided-motor-trigger"
              onClick={() =>
                patch({
                  view: state.view === "both" || state.view === "map" ? state.view : "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "stress",
                  intelShock: "china-export-controls",
                  dualShockB: null,
                  championShockId: null,
                  intelCountry: "China",
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                  autoRotate: false,
                })
              }
            >
              <ShieldAlert size={18} />
              Domino stress-test
              <span className="guided-badge">{totalTechs} TECHS</span>
            </button>
            <button
              className="guided-motor-trigger"
              onClick={() => guide("battery-chain")}
            >
              <Layers size={18} />
              6-stage battery chain
              <span className="guided-badge">6 STAGES</span>
            </button>
            <button
              className="guided-motor-trigger"
              aria-haspopup="dialog"
              onClick={(event) => {
                motorReturnFocus.current = event.currentTarget;
                dispatch({ type: "variant", id: "ndfeb" });
                if (state.view === "compare" || state.view === "statistics")
                  view("surface");
                setDialog("motor");
              }}
            >
              <Orbit size={18} />
              Traction motor cutaway
              <span className="guided-badge">3D</span>
            </button>
            <button onClick={() => search("material")}>
              <Globe2 size={18} />
              Explore by material
              <ChevronRight size={14} />
            </button>
            <button onClick={() => search("country")}>
              <Map size={18} />
              Explore by country
              <ChevronRight size={14} />
            </button>
            <button onClick={() => guide("blade")}>
              <Fan size={18} />
              Inside a turbine blade
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("battery")}>
              <Battery size={18} />
              NMC811 vs LFP study
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("power")}>
              <Cpu size={18} />
              Si, SiC & GaN power
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("germanium")}>
              <ScanEye size={18} />
              Who uses germanium?
              <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="rail-footnote">
            An interactive scientific experience.
            <br />
            Built by Astra.
          </div>
        </aside>
        <main
          className={`explorer${routeOnlyMode ? " route-explorer" : ""}${chainMode ? " chain-explorer" : ""}`}
        >
          <div className="mobile-tech">
            <label>
              Scope
              <select
                aria-label="Scope or product on mobile"
                value={isGlobal ? "__global__" : variant.id}
                onChange={(event) => {
                  if (event.target.value === "__global__") {
                    patch({
                      geoLayer: "chain",
                      intelScope: "global",
                      intelDeck:
                        state.intelDeck === "chain"
                          ? "plants"
                          : state.intelDeck,
                      supplyFacility: null,
                      autoRotate: false,
                    });
                  } else {
                    selectProduct(event.target.value);
                  }
                }}
              >
                <option value="__global__">
                  All {totalTechs} Technologies · Global ({totalFacilities}{" "}
                  plants)
                </option>
                {data.technologies.map((t) => (
                  <optgroup key={t.id} label={t.name}>
                    {t.variants.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          {!isComparing && !hasEarthView && (
            <div className="explorer-heading">
              <div>
                <h1>
                  {m.name} · {measureNames[state.measure]}
                </h1>
                <p>
                  Dated country-level statistics and reviewed source records.
                </p>
              </div>
            </div>
          )}
          {!isComparing && !hasEarthView && (
            <div className="explorer-toolbar">
              <div className="view-tabs" aria-label="Map view">
                {(
                  [
                    { id: "surface", label: "Surface", Icon: Globe2 },
                    { id: "both", label: "Both sides", Icon: Contrast },
                    { id: "map", label: "Map", Icon: Map },
                    {
                      id: "statistics",
                      label: "Statistics",
                      Icon: ChartNoAxesColumn,
                    },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    className={state.view === id ? "active" : ""}
                    aria-pressed={state.view === id}
                    onClick={() => view(id)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>
              <label className="measure-select">
                <span>Measure</span>
                <select
                  aria-label="Data measure"
                  value={state.measure}
                  onChange={(e) =>
                    patch({
                      measure: e.target.value as Measure,
                      autoRotate: false,
                    })
                  }
                >
                  {Object.entries(measureNames).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div
            className={`main-visual${hasEarthView ? " spatial-stage" : ""}${cinemaMode && hasEarthView ? " cinema-stage" : ""}`}
          >
            {hasEarthView && (
              <GlobeSpatialHud
                state={state}
                kicker={
                  chainMode && activeChampionShock
                    ? `SINGLE-COMPANY SHOCK · ${activeChampionShock.champion.country.toUpperCase()}`
                    : chainMode && activeDualShock
                      ? `COMPOUND DUAL-SHOCK · ${activeDualShock.resultA.country.toUpperCase()} + ${activeDualShock.resultB.country.toUpperCase()}`
                      : chainMode && activeByproductTrace && state.intelDeck === "stress" && !activeStress
                        ? `BYPRODUCT CASCADE · ${activeByproductTrace.model.hostIndustry.toUpperCase()} (SIMULATION)`
                        : chainMode && activeDuel
                          ? `ECONOMY DUEL · ${totalTechs} TECHNOLOGIES × 6 STAGES`
                          : chainMode && activeStress
                            ? `ACTIVE SHOCK · ${activeStress.country.toUpperCase()}`
                            : chainMode && isGlobal
                              ? `GLOBAL INTELLIGENCE EARTH · ${totalTechs} TECHNOLOGIES`
                              : chainMode && supplyChainOverlay?.stage
                                ? `${tech.name.toUpperCase()} · STAGE ${supplyChainOverlay.stage.order} OF 6`
                                : routeOnlyMode
                                  ? `${tech.name.toUpperCase()} · PRODUCT ROUTE`
                                  : `${m.name.toUpperCase()} · HISTORICAL SITES`
                }
                title={
                  chainMode && activeChampionShock
                    ? `${activeChampionShock.champion.company} Outage`
                    : chainMode && activeDualShock
                      ? `${activeDualShock.resultA.country} + ${activeDualShock.resultB.country} Dual-Shock`
                      : chainMode && activeDuel
                        ? `${activeDuel.countryA} vs. ${activeDuel.countryB}`
                        : chainMode && activeStress
                          ? activeStress.preset?.label ??
                            `${activeStress.country} Chokepoint Stress-Test`
                          : chainMode && isGlobal
                            ? `All ${totalTechs} Technologies · ${totalFacilities} Verified Plants`
                            : chainMode && supplyChainOverlay?.stage
                              ? supplyChainOverlay.stage.name
                              : routeOnlyMode
                                ? variant.name
                                : `${m.name} Around the World`
                }
                subtitle={
                  chainMode && activeChampionShock
                    ? `${activeChampionShock.champion.secretChokepoint} · ${activeChampionShock.affectedTechLabels.join(", ")} (${activeChampionShock.downstreamFacilities.length} exposed downstream plants)`
                    : chainMode && activeDualShock
                      ? `${activeDualShock.combinedAffectedTechIds.length} of ${totalTechs} techs · ${activeDualShock.overlappingStages.length} overlapping stages · ${activeDualShock.vanishedBackups.length} ex-country backups vanished`
                      : chainMode && activeDuel
                        ? `Stage edge ${activeDuel.totalStagesALeads}–${activeDuel.totalStagesBLeads} · ${activeDuel.countsA.total} vs. ${activeDuel.countsB.total} plants · ${activeDuel.sharpGapStages.length} sharp depth gaps`
                        : chainMode && activeStress
                          ? `${activeStress.affectedTechIds.length} of ${totalTechs} technologies · ${activeStress.affectedStages.length} stages · ${activeStress.exCountryAlternatives.operating.length} operating ex-${activeStress.country} alternatives`
                          : chainMode && isGlobal
                            ? `${totalStages} supply-chain stages · ${totalArcs} trade corridors · ${HIDDEN_CHAMPIONS.length} Hidden Champions`
                            : chainMode && supplyChainOverlay?.stage
                              ? supplyChainOverlay.stage.tagline
                              : routeOnlyMode
                                ? "Documented regional and global product route stages"
                                : "USGS historical mineral records and country-level evidence"
                }
                techName={tech.name}
                cinemaMode={cinemaMode}
                briefingsOpen={briefingsOpen}
                openPopover={hudPopover}
                onOpenPopover={setHudPopover}
                onPatch={patch}
                onView={view}
                onToggleBriefings={openBriefings}
                onToggleCinema={() => setCinemaMode((v) => !v)}
              />
            )}
            {(globeVisible || globeOpened) && (
              <Suspense
                fallback={
                  globeVisible && (
                    <div className="globe-stage">
                      <div className="globe-loading" role="status">
                        <span className="loader" /> Preparing the Earth…
                      </div>
                    </div>
                  )
                }
              >
                <Globe
                  world={world}
                  sites={
                    routeOnlyMode || (chainMode && !state.showSitesOverlay)
                      ? noSites
                      : sites
                  }
                  route={route}
                  supplyChain={supplyChainOverlay}
                  focusPoint={focusStop}
                  state={state}
                  color={m.color}
                  materialName={m.name}
                  onSite={(id) => dispatch({ type: "site", id })}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  onInteract={() => {
                    if (state.autoRotate) patch({ autoRotate: false });
                    setFocusStop(null);
                  }}
                  onPatch={patch}
                  hidden={!globeVisible || dialog === "motor"}
                />
              </Suspense>
            )}
            {state.view === "map" && (
              <div className="flat-map-view">
                {regionalRoute ? (
                  <RegionalRouteMap route={regionalRoute} world={world} />
                ) : (
                  <WorldMap
                    world={world}
                    sites={
                      routeOnlyMode || (chainMode && !state.showSitesOverlay)
                        ? noSites
                        : sites
                    }
                    route={route}
                    supplyChain={supplyChainOverlay}
                    rows={countryRows}
                    shadeCountries={false}
                    selected={state.site}
                    country={state.country}
                    material={m.id}
                    measure={state.measure}
                    onCountry={(name) => dispatch({ type: "country", name })}
                    onSite={(id) => dispatch({ type: "site", id })}
                    color={m.color}
                  />
                )}
                <p className="map-caption">
                  {supplyChainOverlay
                    ? `${supplyChainOverlay.mode === "champion-shock" ? (supplyChainOverlay.shockSummaryLabel ?? "Single-Company Shock") : supplyChainOverlay.mode === "duel" ? `Economy Duel · ${supplyChainOverlay.duelLabels?.countryA ?? "A"} (Cyan) vs. ${supplyChainOverlay.duelLabels?.countryB ?? "B"} (Coral)` : supplyChainOverlay.mode === "stress" ? (supplyChainOverlay.shockSummaryLabel ?? "Chokepoint stress-test · Disrupted hub vs. ex-country alternatives") : supplyChainOverlay.mode === "global" ? `All ${totalTechs} technologies · ${totalFacilities} verified facilities` : `${supplyChainOverlay.stage?.name ?? ""} · Reported stage share`} · Select countries, champions, straits, or plants`
                    : routeOnlyMode
                      ? `${regionalRoute ? "Regional view · " : ""}Great-circle connectors between route stages`
                      : "All regions in one view · Select a country or historical site"}
                </p>
              </div>
            )}
            {state.view === "statistics" && (
              <div className="statistics-view">
                <div className="country-map-heading">
                  <h2>{m.name} around the world</h2>
                  <p>
                    Country-level {measureNames[state.measure].toLowerCase()} ·{" "}
                    {state.measure === "reserves"
                      ? "MCS 2026 stock figures"
                      : "2025 estimates"}
                  </p>
                </div>
                <WorldMap
                  world={world}
                  rows={countryRows}
                  country={state.country}
                  material={m.id}
                  measure={state.measure}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  color={m.color}
                />
                <p className="map-caption">
                  Shading shows relative country values · Unquantified countries
                  remain dark
                </p>
                <Suspense fallback={<div className="empty">Loading statistics…</div>}>
                  <Statistics
                    material={m.id}
                    measure={state.measure}
                    country={state.country}
                    onCountry={(name) => dispatch({ type: "country", name })}
                    onSource={source}
                  />
                </Suspense>
              </div>
            )}
            {state.view === "compare" && (
              <Suspense fallback={<div className="empty">Loading comparison…</div>}>
                <Compare
                  state={state}
                  world={world}
                  onPatch={patch}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  onSource={source}
                />
              </Suspense>
            )}
            {geoError && (
              <div className="empty">
                Local geography could not be loaded. Country statistics and the
                site browser remain available.
              </div>
            )}
          </div>
          {(briefingsOpen || state.briefingId) && chainMode && (
            <IntelBriefingsBar
              briefingId={state.briefingId}
              stepIndex={state.briefingStep}
              onSelectStep={applyBriefingStep}
              onClose={() => {
                setBriefingsOpen(false);
                patch({ briefingId: null, briefingStep: 0 });
              }}
            />
          )}
          {routeOnlyMode && route && (
            <RouteItinerary
              route={route}
              world={world}
              motorTrigger={motorTrigger}
              activeStop={focusStop?.index ?? null}
              onSelectStop={
                globeVisible
                  ? (stop, index) =>
                      setFocusStop({
                        index,
                        lat: stop.lat,
                        lon: stop.lon,
                        key: Date.now(),
                      })
                  : undefined
              }
              onMotorExplainer={
                state.variant === "ndfeb"
                  ? () => openMotor(motorTrigger.current)
                  : undefined
              }
            >
              {regionalRoute && globeVisible && (
                <RegionalRouteMap route={regionalRoute} world={world} />
              )}
            </RouteItinerary>
          )}
          {chainMode && (
            <UnifiedIntelDeck
              state={state}
              activeChain={activeSupplyChain}
              activeSubsegmentId={chainSubsegment}
              onPatch={patch}
              onSubsegment={setChainSubsegment}
              onCountry={(country) =>
                dispatch({ type: "country", name: country })
              }
              onJumpToStage={jumpToStageOnEarth}
              onSource={source}
              onOpenBoardroom={() => setDialog("boardroom")}
            />
          )}
          {routeOnlyMode && activeSupplyChain && (
            <button
              type="button"
              className="battery-entry sc-launch-card"
              onClick={() =>
                patch({
                  geoLayer: "chain",
                  supplyStage: activeSupplyChain.stages[0].id,
                  supplyChem: "all",
                  supplyFacility: null,
                  country: null,
                  site: null,
                  autoRotate: false,
                })
              }
            >
              <span>
                <strong>
                  Explore the 6-stage {activeSupplyChain.title}
                </strong>
                <small>
                  {activeSupplyChain.stages
                    .map((st) => st.shortName)
                    .join(" → ")}{" "}
                  · {activeSupplyChain.facilities.length} named plants &amp;{" "}
                  {activeSupplyChain.countryDepth.length} country depth profiles
                </small>
              </span>
              <ArrowRight size={20} />
            </button>
          )}
          {!isComparing && !routeOnlyMode && !chainMode && (
            <div className="map-legend">
              <button onClick={() => setDialog("sites")}>
                <i style={{ background: m.color }} />
                <strong>{m.name}</strong>
                <span>
                  ·{" "}
                  {state.view === "statistics"
                    ? measureNames[state.measure]
                    : "Documented sites"}
                </span>
                <Info size={15} />
              </button>
              {state.view !== "statistics" && (
                <>
                  <div
                    className="site-type-legend"
                    aria-label="Site symbol legend"
                  >
                    {siteKinds.map((kind) => (
                      <span key={kind}>
                        <i className={`site-symbol ${kind}`} />
                        {siteKindLabel[kind]}
                      </span>
                    ))}
                  </div>
                  <select
                    aria-label="Filter geographic record type"
                    value={recordType}
                    onChange={(e) => setRecordType(e.target.value)}
                  >
                    <option value="all">All record types</option>
                    <option value="mine">Historical mines</option>
                    <option value="deposit">Deposits / prospects</option>
                    <option value="occurrence">Occurrences</option>
                    <option value="processing facility">
                      Processing facilities
                    </option>
                    <option value="historical record">
                      Unclassified records
                    </option>
                  </select>
                </>
              )}
            </div>
          )}
          {hasEarthView && !routeOnlyMode && !chainMode && (
            <TonnagePanel
              state={state}
              onPatch={patch}
              onCountry={(name) => dispatch({ type: "country", name })}
              onSource={source}
            />
          )}
          {!isComparing &&
            !isGlobal &&
            tech.id === "batteries" &&
            (state.batteryReturn && batteryMaterialIds.has(state.material) ? (
              <button
                className="battery-entry battery-return-bridge"
                onClick={() =>
                  patch({
                    view: "compare",
                    compareMode: "battery",
                    measure:
                      state.measure === "refining" ? "refining" : "production",
                    batteryComponent: returnBatteryComponent,
                    batteryReturn: false,
                    autoRotate: false,
                  })
                }
              >
                <span>
                  <strong>Return to your battery comparison</strong>
                  <small>
                    {state.batteryCapacity} kWh · {m.name} ·{" "}
                    {returnBatteryComponent} ·{" "}
                    {
                      measureNames[
                        state.measure === "refining" ? "refining" : "production"
                      ]
                    }
                    {state.country ? ` · ${state.country}` : ""}
                  </small>
                </span>
                <ArrowRight size={20} />
              </button>
            ) : (
              <button
                className="battery-entry"
                onClick={() => guide("battery")}
              >
                <span>
                  <strong>Compare NMC811 and LFP batteries</strong>
                  <small>Explore materials at the same battery capacity</small>
                </span>
                <ArrowRight size={20} />
              </button>
            ))}
        </main>
        {!isComparing && (
          <Inspector
            state={state}
            onPatch={patch}
            onJumpToStage={jumpToStageOnEarth}
            onOpenBriefings={openBriefings}
            onOpenBoardroom={() => setDialog("boardroom")}
            materialHeadingRef={
              state.variant === "ndfeb" ? materialHeading : undefined
            }
            onMotorExplainer={
              state.variant === "ndfeb" ? () => openMotor() : undefined
            }
            dispatch={(action) =>
              action.type === "variant"
                ? selectProduct(action.id)
                : dispatch(action)
            }
            onSource={source}
            onUsed={() => setDialog("used")}
            onSites={() => setDialog("sites")}
          />
        )}
      </div>
      <footer className="provenance-bar">
        <div>
          <Info size={15} />
          <span>
            Dated USGS releases <b>·</b> Country tables for 8 materials
          </span>
        </div>
        <button
          className="creator-credit"
          onClick={() => setDialog("credits")}
          aria-label="Open creator credits"
        >
          © {COPYRIGHT_YEAR} {CREATOR_NAME}
          <span>Credits</span>
        </button>
        {CONTACT_URL && (
          <a
            className="footer-link"
            href={CONTACT_URL}
            target="_blank"
            rel="noreferrer"
          >
            Custom builds <ArrowUpRight size={13} />
          </a>
        )}
        {REPO_URL && (
          <a
            className="footer-link"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight size={13} />
          </a>
        )}
        <button onClick={() => source(["mcs", "mrds", "earth", "ne"])}>
          View sources <ArrowUpRight size={14} />
        </button>
      </footer>
      {dialog === "credits" && (
        <Suspense fallback={null}>
          <CreditsDialog
            onClose={() => setDialog(null)}
            onSources={() => source()}
          />
        </Suspense>
      )}
      {dialog === "motor" && (
        <Modal
          title="Permanent-magnet traction motor"
          className="traction-motor-dialog"
          onClose={() => {
            setDialog(null);
            requestAnimationFrame(() => {
              const target =
                motorReturnFocus.current && motorReturnFocus.current.isConnected
                  ? motorReturnFocus.current
                  : motorTrigger.current;
              target?.focus({ preventScroll: true });
            });
          }}
        >
          <Suspense fallback={<div className="empty">Loading 3D cutaway…</div>}>
            <TractionMotorExplainer
              reducedMotion={state.reducedMotion}
              onEvidence={(component, material) => {
                setDialog(null);
                dispatch({ type: "component", id: component });
                dispatch({ type: "material", id: material });
                requestAnimationFrame(() => {
                  materialHeading.current?.focus({ preventScroll: true });
                  materialHeading.current?.scrollIntoView({
                    block: "nearest",
                    behavior: "instant",
                  });
                });
              }}
            />
          </Suspense>
        </Modal>
      )}
      {tour !== null && (
        <section
          className={`tour-panel ${tourPaused ? "paused" : ""}`}
          aria-label="Guided tour"
        >
          <div className="tour-top">
            <span>
              <Compass size={16} />
              Guided exploration · {tour + 1} / {tours.length}
            </span>
            <button
              className="icon-button"
              aria-label="Skip guided tour"
              onClick={() => setTour(null)}
            >
              <X size={17} />
            </button>
          </div>
          {!tourPaused && (
            <>
              <h3>{tours[tour].title}</h3>
              <p>{tours[tour].body}</p>
            </>
          )}
          <div className="tour-actions">
            <button onClick={() => setTourPaused(!tourPaused)}>
              {tourPaused ? <Play size={13} /> : <Pause size={13} />}{" "}
              {tourPaused ? "Resume" : "Pause"}
            </button>
            <div>
              {tour > 0 && (
                <button
                  aria-label="Previous tour step"
                  onClick={() => tourStep(tour - 1)}
                >
                  <ArrowLeft size={15} />
                </button>
              )}
              <button
                className="primary-button"
                onClick={() =>
                  tour === 5 ? setTour(null) : tourStep(tour + 1)
                }
              >
                {tour === 5 ? "Explore freely" : "Next"}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {dialog === "search" && (
        <Suspense fallback={null}>
          <CommandPalette
            onSelect={selectSearchResult}
            onPatch={patch}
            onFlyFacility={(fac) => {
              patch({
                view: state.view === "both" || state.view === "map" ? state.view : "surface",
                geoLayer: "chain",
                intelScope: "global",
                intelDeck: "plants",
                intelShock: null,
                dualShockB: null,
                championShockId: null,
                supplyFacility: fac.atlasKey,
                country: null,
                showPlants: true,
                autoRotate: false,
              });
            }}
            onFlyChampion={(hc, shock) => {
              patch({
                view: state.view === "both" || state.view === "map" ? state.view : "surface",
                geoLayer: "chain",
                intelScope: "global",
                intelDeck: "champions",
                intelShock: null,
                dualShockB: null,
                showHiddenChampions: true,
                selectedChampion: hc.id,
                championShockId: shock ? hc.id : null,
                supplyFacility: null,
                country: null,
                showShading: true,
                showPlants: true,
                showArcs: true,
                autoRotate: false,
              });
            }}
            onBatteryStudy={() => guide("battery")}
            onMotorExplainer={() => guide("motor")}
            onOpenBriefings={openBriefings}
            onOpenBoardroom={() => setDialog("boardroom")}
            onToggleCinema={() => setCinemaMode((v) => !v)}
            onOpenAskDialog={(prefill?: string) => {
              if (prefill && prefill.trim()) {
                setAskHistory((prev) => [
                  ...prev.slice(-11),
                  {
                    id: (prev.at(-1)?.id ?? 0) + 1,
                    question: prefill.trim(),
                    answer: askRagAnalyst(
                      prefill.trim(),
                      state.batteryCapacity,
                      prev.at(-1)?.answer.memory,
                    ),
                  },
                ]);
              }
              setDialog("ask");
            }}
            capacity={state.batteryCapacity}
            initial={searchInitial}
            kind={searchKind}
            onClose={() => setDialog(null)}
          />
        </Suspense>
      )}
      {dialog === "boardroom" && (
        <Suspense fallback={null}>
          <BoardroomBrief
            initialMode={
              activeDuel
                ? "duel"
                : activeStress || (isGlobal && state.intelDeck === "stress")
                  ? "stress"
                  : !isGlobal && activeSupplyChain
                    ? "tech"
                    : state.intelDeck === "duel"
                      ? "duel"
                      : "stress"
            }
            activeChain={activeSupplyChain}
            stressResult={
              activeStress ?? runStressTest("china-export-controls")
            }
            duelResult={
              activeDuel ??
              compareTwoEconomies(state.duelCountryA, state.duelCountryB)
            }
            onClose={() => setDialog(null)}
          />
        </Suspense>
      )}
      {dialog === "ask" && (
        <Suspense fallback={null}>
          <AskDialog
            history={askHistory}
            setHistory={setAskHistory}
            capacity={state.batteryCapacity}
            onRagAction={(act: RagAction) => {
              if (act.kind === "country") {
                const centroid = COUNTRY_CENTROIDS[act.target];
                if (centroid) {
                  setFocusStop({
                    index: -1,
                    lat: centroid[1],
                    lon: centroid[0],
                    key: Date.now(),
                  });
                }
                patch({
                  view: "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "country",
                  intelCountry: act.target,
                  country: act.target !== "European Union" ? act.target : null,
                  intelShock: null,
                  autoRotate: false,
                });
              } else if (act.kind === "tech") {
                const [tid, sid] = act.target.split(":");
                const meta = TECHNOLOGY_META_BY_ID[tid];
                if (meta) {
                  patch({
                    view: "surface",
                    geoLayer: "chain",
                    intelScope: "tech",
                    intelDeck: "chain",
                    variant: meta.defaultVariantId,
                    supplyStage: sid ?? "raw-extraction",
                    intelShock: null,
                    autoRotate: false,
                  });
                }
              } else if (act.kind === "champion") {
                const hc = HIDDEN_CHAMPIONS.find((c) => c.id === act.target);
                if (hc) {
                  setFocusStop({
                    index: -1,
                    lat: hc.lat,
                    lon: hc.lon,
                    key: Date.now(),
                  });
                }
                patch({
                  view: "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "champions",
                  showHiddenChampions: true,
                  selectedChampion: act.target,
                  autoRotate: false,
                });
              } else if (act.kind === "shock") {
                patch({
                  view: "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "stress",
                  intelShock: act.target,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                  autoRotate: false,
                });
              } else if (act.kind === "scale") {
                patch({
                  view: "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "scale",
                  intelShock: null,
                  autoRotate: false,
                });
              } else {
                patch({
                  view: "surface",
                  geoLayer: "chain",
                  intelScope: "global",
                  intelDeck: "truth",
                  intelShock: null,
                  autoRotate: false,
                });
              }
            }}
            onClose={() => {
              setDialog(null);
              requestAnimationFrame(() =>
                askTrigger.current?.focus({ preventScroll: true }),
              );
            }}
          />
        </Suspense>
      )}
      {dialog === "sources" && (
        <SourceDrawer ids={sourceIds} onClose={() => setDialog(null)} />
      )}
      {dialog === "used" && (
        <UsedInDialog
          material={m.id}
          dispatch={dispatch}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "sites" && (
        <SitesDialog
          material={m.id}
          onSite={(id) => {
            selectSite(id);
            view("surface");
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
