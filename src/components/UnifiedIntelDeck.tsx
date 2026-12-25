import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  Check,
  Copy,
  Crown,
  FileText,
  Flag,
  GitBranch,
  Globe2,
  Layers,
  MapPin,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  allSupplyChainSources,
  DEPTH_LEVEL_LABELS,
  FACILITY_STATE_LABELS,
  STATUS_LABELS,
  type Provenance,
  type TechnologySupplyChain,
} from "../data/supply-chains";
import {
  allAtlasFacilities,
  compareTwoEconomies,
  concentrationLeaderboard,
  countryPowerSilhouette,
  crmaBreachSummary,
  ECONOMY_DUEL_PRESETS,
  facilityStateCounts,
  generateCountryBriefingMd,
  generateEconomyDuelBriefingMd,
  generateStressTestBriefingMd,
  isPipelineFacility,
  isStalledFacility,
  profiledAtlasCountries,
  runStressTest,
  STRESS_TEST_PRESETS,
  TECHNOLOGY_META,
  TECHNOLOGY_META_BY_ID,
  type AtlasFacility,
  type ConcentrationBasis,
} from "../data/supply-chains/atlas";
import {
  allIntelOverlaySources,
  BYPRODUCT_CASCADES,
  DUAL_SHOCK_PRESETS,
  ENGINEERING_SUBSTITUTIONS,
  EU_CRMA_CEILING_PCT,
  HIDDEN_CHAMPION_CATEGORY_LABELS,
  HIDDEN_CHAMPIONS,
  INVISIBLE_BADGES,
  MATURITY_LABELS,
  PIPELINE_HORIZON_ENTRIES,
  POLICY_BENCHMARKS,
  TTS_FRAMEWORK,
  type HiddenChampionCategory,
  type InvisibleBadgeId,
  type TtsSimulationParams,
} from "../data/intel-overlays";
import {
  runCompoundDualShock,
  simulateTimeToSurvive,
  traceByproductCascade,
} from "../data/intel-overlays/domino";
import type { IntelDeck, State } from "../state";
import { SupplyChainExplorer } from "./SupplyChainExplorer";
import {
  GeologyTruthDeck,
  ScaleCalculatorDeck,
  UnifiedCountryDossierDeck,
} from "./WaveEModules";
import { DominoMentalMap } from "./DominoMentalMap";

function downloadMd(contents: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/markdown;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CompactProvenance({ provenance }: { provenance: Provenance }) {
  return (
    <span className="sc-provenance compact">
      <span className={`sc-status sc-status-${provenance.status}`}>
        {STATUS_LABELS[provenance.status]}
      </span>
      <span className="sc-date">{provenance.date}</span>
      <a
        href={provenance.url}
        target="_blank"
        rel="noreferrer"
        title={`${provenance.scope} (${provenance.locator})`}
      >
        {provenance.locator}
        <ArrowUpRight size={11} aria-hidden="true" />
      </a>
    </span>
  );
}

const MAJOR_ECONOMY_CHIPS = [
  "China",
  "United States",
  "European Union",
  "Japan",
  "South Korea",
  "Taiwan",
  "Germany",
  "Australia",
  "Canada",
  "Brazil",
  "South Africa",
  "Indonesia",
  "Chile",
  "Netherlands",
  "United Kingdom",
  "Qatar",
];

function scrollToGlobeTop(reducedMotion: boolean) {
  const explorer = document.querySelector(".explorer");
  explorer?.scrollTo({
    top: 0,
    behavior: reducedMotion ? "instant" : "smooth",
  });
  window.scrollTo({
    top: 0,
    behavior: reducedMotion ? "instant" : "smooth",
  });
}

export function UnifiedIntelDeck({
  state,
  activeChain,
  activeSubsegmentId,
  onPatch,
  onSubsegment,
  onCountry,
  onJumpToStage,
  onSource,
  onOpenBoardroom,
}: {
  state: State;
  activeChain: TechnologySupplyChain | undefined;
  activeSubsegmentId: string | null;
  onPatch: (patch: Partial<State>) => void;
  onSubsegment: (subId: string | null) => void;
  onCountry: (country: string | null) => void;
  onJumpToStage: (
    technologyId: string,
    variantId: string,
    stageId: string,
    facilityId?: string | null,
  ) => void;
  onSource: (ids: string[]) => void;
  onOpenBoardroom?: () => void;
}) {
  const allFacilities = useMemo(() => allAtlasFacilities(), []);
  const globalCounts = useMemo(
    () => facilityStateCounts(allFacilities),
    [allFacilities],
  );
  const countries = useMemo(() => profiledAtlasCountries(), []);
  const duelEconomies = useMemo(() => {
    const names = countries.map((c) => c.country);
    if (!names.includes("Japan & South Korea")) {
      names.splice(3, 0, "Japan & South Korea");
    }
    return names;
  }, [countries]);
  const leaderboard = useMemo(() => concentrationLeaderboard(), []);
  const crmaSummary = useMemo(() => crmaBreachSummary(EU_CRMA_CEILING_PCT), []);
  const allSourceIds = useMemo(
    () =>
      Array.from(
        new Set([
          ...allSupplyChainSources.map((s) => s.id),
          ...allIntelOverlaySources.map((s) => s.id),
        ]),
      ),
    [],
  );

  const [altTab, setAltTab] = useState<"operating" | "pipeline" | "stalled">(
    "operating",
  );
  const [dominoTab, setDominoTab] = useState<"wargame" | "byproduct" | "tts">(
    () => (state.byproductHostId && !state.intelShock ? "byproduct" : "wargame"),
  );
  const [ttsParams, setTtsParams] = useState<TtsSimulationParams>(
    TTS_FRAMEWORK.defaultParams,
  );
  const [champCategory, setChampCategory] = useState<
    "all" | HiddenChampionCategory
  >("all");
  const [champTech, setChampTech] = useState<string>("all");
  const [champBadge, setChampBadge] = useState<"all" | InvisibleBadgeId>("all");
  const [champQuery, setChampQuery] = useState("");
  const [plantQuery, setPlantQuery] = useState("");
  const [lbBasis, setLbBasis] = useState<"all" | ConcentrationBasis>("all");
  const [lbTech, setLbTech] = useState<string>("all");
  const [lbStageOrder, setLbStageOrder] = useState<number | "all">("all");
  const [lbOnlyBreaches, setLbOnlyBreaches] = useState(false);
  const [briefNotice, setBriefNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const totalTechs = TECHNOLOGY_META.length;
  const totalStages = leaderboard.length;

  useEffect(() => {
    if (state.byproductHostId && !state.intelShock) {
      setDominoTab("byproduct");
    } else if (state.intelShock && state.dualShockB) {
      setDominoTab("wargame");
    }
  }, [state.byproductHostId, state.intelShock, state.dualShockB]);

  const activeStressTarget = state.intelShock
    ? state.intelShock.startsWith("country:")
      ? state.intelShock.slice(8)
      : state.intelShock
    : state.intelCountry || "china-export-controls";
  const stressResult = useMemo(
    () => runStressTest(activeStressTarget),
    [activeStressTarget],
  );
  const dualShockResult = useMemo(
    () =>
      state.intelShock && state.dualShockB
        ? runCompoundDualShock(state.intelShock, state.dualShockB)
        : null,
    [state.intelShock, state.dualShockB],
  );
  const activeByproductHostId =
    state.byproductHostId ?? BYPRODUCT_CASCADES[0].id;
  const byproductTrace = useMemo(
    () => traceByproductCascade(activeByproductHostId, state.byproductDropPct),
    [activeByproductHostId, state.byproductDropPct],
  );
  const ttsReadout = useMemo(
    () =>
      simulateTimeToSurvive(
        {
          peakSharePct: dualShockResult
            ? Math.max(
                dualShockResult.resultA.peakStage?.sharePct ?? 80,
                dualShockResult.resultB.peakStage?.sharePct ?? 80,
              )
            : stressResult.peakStage?.sharePct ?? 85,
          exOperatingCount: dualShockResult
            ? dualShockResult.survivingOperating.length
            : stressResult.exCountryAlternatives.operating.length,
          exPipelineCount: dualShockResult
            ? dualShockResult.survivingPipeline.length
            : stressResult.exCountryAlternatives.pipeline.length,
          stalledCount: dualShockResult
            ? dualShockResult.survivingStalled.length
            : stressResult.exCountryAlternatives.stalled.length,
          isSingleCompanyMonopoly: Boolean(state.championShockId),
        },
        state.ttsPhase,
        ttsParams,
      ),
    [dualShockResult, stressResult, state.championShockId, state.ttsPhase, ttsParams],
  );
  const filteredChampions = useMemo(() => {
    const q = champQuery.trim().toLowerCase();
    return HIDDEN_CHAMPIONS.filter((hc) => {
      if (champCategory !== "all" && hc.category !== champCategory)
        return false;
      if (champTech !== "all" && !hc.affectedTechIds.includes(champTech))
        return false;
      if (
        champBadge !== "all" &&
        !hc.vulnerabilityBadges.includes(champBadge)
      )
        return false;
      if (!q) return true;
      return [
        hc.company,
        hc.hqCity,
        hc.country,
        hc.publicIdentity,
        hc.secretChokepoint,
        hc.whyIrreplaceable,
        hc.shareDisplay,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [champCategory, champTech, champBadge, champQuery]);
  const activeAltList = stressResult.exCountryAlternatives[altTab];
  const stressEscapeHatches = useMemo(
    () =>
      ENGINEERING_SUBSTITUTIONS.filter((s) =>
        stressResult.affectedTechIds.includes(s.technologyId),
      ),
    [stressResult.affectedTechIds],
  );

  const duelResult = useMemo(
    () => compareTwoEconomies(state.duelCountryA, state.duelCountryB),
    [state.duelCountryA, state.duelCountryB],
  );

  const silhouette = useMemo(
    () => countryPowerSilhouette(state.intelCountry),
    [state.intelCountry],
  );

  const filteredFacilities = useMemo(() => {
    const q = plantQuery.trim().toLowerCase();
    return allFacilities.filter((fac) => {
      if (
        state.intelTechFilter !== "all" &&
        fac.technologyId !== state.intelTechFilter
      )
        return false;
      if (
        state.intelPlantFilter === "operating" &&
        fac.facilityState !== "operating"
      )
        return false;
      if (
        state.intelPlantFilter === "pipeline" &&
        !isPipelineFacility(fac.facilityState)
      )
        return false;
      if (
        state.intelPlantFilter === "stalled" &&
        !isStalledFacility(fac.facilityState)
      )
        return false;
      if (
        state.intelStageOrder !== "all" &&
        fac.stageOrder !== state.intelStageOrder
      )
        return false;
      if (!q) return true;
      return [
        fac.company,
        fac.name,
        fac.city,
        fac.country,
        fac.techLabel,
        fac.stageShortName,
        fac.productForm,
        fac.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    allFacilities,
    state.intelTechFilter,
    state.intelPlantFilter,
    state.intelStageOrder,
    plantQuery,
  ]);

  const filteredLeaderboard = useMemo(
    () =>
      leaderboard.filter((entry) => {
        if (lbBasis !== "all" && entry.basis !== lbBasis) return false;
        if (lbTech !== "all" && entry.technologyId !== lbTech) return false;
        if (lbStageOrder !== "all" && entry.stageOrder !== lbStageOrder)
          return false;
        if (
          lbOnlyBreaches &&
          !(
            entry.basis === "global-share" &&
            entry.sharePct !== null &&
            entry.sharePct > EU_CRMA_CEILING_PCT
          )
        ) {
          return false;
        }
        return true;
      }),
    [leaderboard, lbBasis, lbTech, lbStageOrder, lbOnlyBreaches],
  );

  const filteredHorizon = useMemo(
    () =>
      PIPELINE_HORIZON_ENTRIES.filter((entry) => {
        if (lbTech !== "all" && entry.technologyId !== lbTech) return false;
        if (lbStageOrder !== "all" && entry.stageOrder !== lbStageOrder)
          return false;
        return true;
      }),
    [lbTech, lbStageOrder],
  );

  const activeDeck: IntelDeck =
    state.intelScope === "global" && state.intelDeck === "chain"
      ? "plants"
      : state.intelDeck;

  const selectDeck = (deck: IntelDeck) => {
    if (deck === "chain") {
      onPatch({
        intelScope: "tech",
        intelDeck: "chain",
        supplyFacility: null,
        autoRotate: false,
      });
      return;
    }
    if (deck === "stress") {
      onPatch({
        intelScope: "global",
        intelDeck: "stress",
        intelShock: state.intelShock ?? "china-export-controls",
        showShading: true,
        showPlants: true,
        showArcs: true,
        autoRotate: false,
      });
      return;
    }
    if (deck === "champions") {
      onPatch({
        intelScope: "global",
        intelDeck: "champions",
        showHiddenChampions: true,
        intelShock: null,
        dualShockB: null,
        showShading: true,
        showPlants: true,
        autoRotate: false,
      });
      return;
    }
    if (deck === "duel") {
      onPatch({
        intelScope: "global",
        intelDeck: "duel",
        intelShock: null,
        dualShockB: null,
        championShockId: null,
        showShading: true,
        showPlants: true,
        showArcs: true,
        autoRotate: false,
      });
      return;
    }
    if (deck === "plants") {
      onPatch({
        intelScope: "global",
        intelDeck: "plants",
        intelShock: null,
        dualShockB: null,
        championShockId: null,
        showPlants: true,
        autoRotate: false,
      });
      return;
    }
    onPatch({
      intelScope: "global",
      intelDeck: deck,
      autoRotate: false,
    });
  };

  const handleDownloadBrief = () => {
    if (activeDeck === "duel") {
      const md = generateEconomyDuelBriefingMd(duelResult);
      const slug = `${duelResult.countryA}-vs-${duelResult.countryB}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      downloadMd(md, `material-earth-duel-${slug}-briefing.md`);
      setBriefNotice(
        `Downloaded ${duelResult.countryA} vs. ${duelResult.countryB} Economy Duel briefing (.md).`,
      );
      return;
    }
    if (activeDeck === "country") {
      const md = generateCountryBriefingMd(silhouette);
      const slug = silhouette.country.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      downloadMd(md, `material-earth-country-${slug}-briefing.md`);
      setBriefNotice(
        `Downloaded ${silhouette.country} ${totalTechs}-technology executive briefing (.md).`,
      );
      return;
    }
    const md = generateStressTestBriefingMd(stressResult);
    const slug = (stressResult.preset?.id ?? stressResult.country)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    downloadMd(md, `material-earth-stress-test-${slug}-briefing.md`);
    setBriefNotice(
      `Downloaded ${stressResult.country} chokepoint stress-test briefing (.md).`,
    );
  };

  const handleCopyBrief = async () => {
    const md =
      activeDeck === "duel"
        ? generateEconomyDuelBriefingMd(duelResult)
        : activeDeck === "country"
          ? generateCountryBriefingMd(silhouette)
          : generateStressTestBriefingMd(stressResult);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setBriefNotice(
        "Copied Markdown executive briefing with primary URLs to clipboard.",
      );
      setTimeout(() => setCopied(false), 2500);
    } catch {
      handleDownloadBrief();
    }
  };

  const locateOnGlobalEarth = (fac: AtlasFacility) => {
    onPatch({
      intelScope: "global",
      supplyFacility: fac.atlasKey,
      country: null,
      showPlants: true,
      autoRotate: false,
    });
    scrollToGlobeTop(state.reducedMotion);
  };

  return (
    <div className="unified-intel-deck">
      <div className="uid-nav-row">
        <nav
          className="uid-tabs"
          role="tablist"
          aria-label="Intelligence views synced to the 3D Earth"
        >
          {activeChain && (
            <button
              type="button"
              role="tab"
              aria-selected={activeDeck === "chain"}
              className={activeDeck === "chain" ? "active" : ""}
              onClick={() => selectDeck("chain")}
            >
              <Layers size={14} aria-hidden="true" />
              <span>6-Stage Explorer</span>
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "stress"}
            className={activeDeck === "stress" ? "active" : ""}
            onClick={() => selectDeck("stress")}
          >
            <ShieldAlert size={14} aria-hidden="true" />
            <span>Domino &amp; Stress</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "champions"}
            className={activeDeck === "champions" ? "active" : ""}
            onClick={() => selectDeck("champions")}
          >
            <Crown size={14} aria-hidden="true" />
            <span>Hidden Champions ({HIDDEN_CHAMPIONS.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "truth"}
            className={activeDeck === "truth" ? "active" : ""}
            onClick={() => selectDeck("truth")}
          >
            <Flag size={14} aria-hidden="true" />
            <span>Geology, Owners &amp; Controls</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "scale"}
            className={activeDeck === "scale" ? "active" : ""}
            onClick={() => selectDeck("scale")}
          >
            <Calculator size={14} aria-hidden="true" />
            <span>BOM Scale Math</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "duel"}
            className={activeDeck === "duel" ? "active" : ""}
            onClick={() => selectDeck("duel")}
          >
            <Scale size={14} aria-hidden="true" />
            <span>Economy Duel</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "plants"}
            className={activeDeck === "plants" ? "active" : ""}
            onClick={() => selectDeck("plants")}
          >
            <Globe2 size={14} aria-hidden="true" />
            <span>All {allFacilities.length} Plants</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "leaderboard"}
            className={activeDeck === "leaderboard" ? "active" : ""}
            onClick={() => selectDeck("leaderboard")}
          >
            <BarChart3 size={14} aria-hidden="true" />
            <span>{totalStages}-Stage Ranking</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDeck === "country"}
            className={activeDeck === "country" ? "active" : ""}
            onClick={() => selectDeck("country")}
          >
            <Table2 size={14} aria-hidden="true" />
            <span>Country Dossier</span>
          </button>
        </nav>

        {activeDeck !== "chain" && (
          <div className="uid-actions">
            {onOpenBoardroom && (
              <button
                type="button"
                className="sc-action-btn boardroom-trigger-btn"
                onClick={onOpenBoardroom}
              >
                <Printer size={13} /> Boardroom PDF
              </button>
            )}
            <button
              type="button"
              className="sc-action-btn"
              onClick={handleDownloadBrief}
            >
              <FileText size={13} /> Briefing (.md)
            </button>
            <button
              type="button"
              className="sc-action-btn"
              onClick={handleCopyBrief}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy brief"}
            </button>
            <button
              type="button"
              className="sc-action-btn"
              onClick={() => onSource(allSourceIds)}
            >
              <BookOpen size={13} /> Sources ({allSourceIds.length})
            </button>
          </div>
        )}
      </div>

      {briefNotice && activeDeck !== "chain" && (
        <p className="sc-export-notice" role="status">
          {briefNotice}
        </p>
      )}

      {/* ============ DECK 1: 6-STAGE EXPLORER + FOLLOW-THE-ATOM SVG ============ */}
      {activeDeck === "chain" && activeChain && (
        <SupplyChainExplorer
          chain={activeChain}
          stageId={state.supplyStage}
          chemistry={state.supplyChem}
          selectedCountry={state.country}
          selectedFacilityId={state.supplyFacility}
          activeSubsegmentId={activeSubsegmentId}
          showCrmaCeiling={state.showCrmaCeiling}
          horizonMode={state.horizonMode}
          reducedMotion={state.reducedMotion}
          onStage={(stageId) =>
            onPatch({
              supplyStage: stageId,
              supplyFacility: null,
              autoRotate: false,
            })
          }
          onChemistry={(chem) =>
            onPatch({
              supplyChem: chem,
              supplyFacility: null,
              autoRotate: false,
            })
          }
          onSubsegment={onSubsegment}
          onCountry={onCountry}
          onFacility={(facilityId) =>
            onPatch({
              supplyFacility: facilityId,
              country: null,
              autoRotate: false,
            })
          }
          onSource={onSource}
          onStressTestCountry={(country) => {
            onPatch({
              intelScope: "global",
              intelDeck: "stress",
              intelShock: `country:${country}`,
              intelCountry: country,
              showShading: true,
              showPlants: true,
              showArcs: true,
              autoRotate: false,
            });
            scrollToGlobeTop(state.reducedMotion);
          }}
          onSelectChokepoint={(chokepointId) => {
            onPatch({
              showMaritime: true,
              selectedChokepoint: chokepointId,
              showArcs: true,
              autoRotate: false,
            });
            scrollToGlobeTop(state.reducedMotion);
          }}
          onToggleCrma={() =>
            onPatch({ showCrmaCeiling: !state.showCrmaCeiling })
          }
          onHorizonMode={(horizonMode) => onPatch({ horizonMode })}
          onOpenBoardroom={onOpenBoardroom}
          onSelectChampion={(championId, shock) => {
            onPatch({
              intelScope: "global",
              showHiddenChampions: true,
              selectedChampion: championId,
              championShockId: shock ? championId : null,
              intelShock: null,
              dualShockB: null,
              showShading: true,
              showPlants: true,
              showArcs: true,
              autoRotate: false,
            });
            scrollToGlobeTop(state.reducedMotion);
          }}
          onJumpToTech={(techId, variantId) =>
            onJumpToStage(techId, variantId, "raw-extraction")
          }
        />
      )}

      {/* ============ DECK 2: DOMINO CONTAGION & STRESS-TEST ENGINE ============ */}
      {activeDeck === "stress" && (
        <div className="atlas-panel uid-panel">
          <DominoMentalMap
            state={state}
            onPatch={onPatch}
            onJumpToStage={onJumpToStage}
            onScrollToGlobe={() => scrollToGlobeTop(state.reducedMotion)}
          />

          <div
            className="domino-mode-bar"
            role="tablist"
            aria-label="Domino Engine mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dominoTab === "wargame"}
              className={dominoTab === "wargame" ? "active" : ""}
              onClick={() => setDominoTab("wargame")}
            >
              <Zap size={13} aria-hidden="true" />
              <span>Wargame &amp; Compound Dual-Shock</span>
              {dualShockResult && <em className="domino-live-dot">2× LIVE</em>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dominoTab === "byproduct"}
              className={dominoTab === "byproduct" ? "active" : ""}
              onClick={() => {
                setDominoTab("byproduct");
                if (!state.byproductHostId) {
                  onPatch({ byproductHostId: BYPRODUCT_CASCADES[0].id });
                }
              }}
            >
              <GitBranch size={13} aria-hidden="true" />
              <span>Host-Industry Byproduct Cascade (5)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dominoTab === "tts"}
              className={dominoTab === "tts" ? "active" : ""}
              onClick={() => setDominoTab("tts")}
            >
              <Activity size={13} aria-hidden="true" />
              <span>Time-to-Survive (TTS) Scrubber</span>
              <em className="sim-pill-tag">SIMULATION</em>
            </button>
          </div>

          {dominoTab === "byproduct" && byproductTrace && (
            <div className="byproduct-cascade-panel">
              <div className="sim-firewall-banner" role="note">
                <span className="sim-badge">SCENARIO SIMULATION</span>
                <p>
                  <strong>Fact vs. Simulation Firewall:</strong> Host-industry
                  companionality shares below are empirical primary-source facts
                  (Nassar et al. 2015, Maslin &amp; Day 2022, USGS MCS 2026).
                  The throughput drop slider models a deterministic scenario
                  shock—not an empirical forecast.
                </p>
              </div>

              <div className="byproduct-host-grid" role="group" aria-label="Choose host industry to shock">
                {BYPRODUCT_CASCADES.map((bc) => {
                  const active = bc.id === byproductTrace.model.id;
                  return (
                    <button
                      key={bc.id}
                      type="button"
                      className={`byproduct-host-btn${active ? " active" : ""}`}
                      aria-pressed={active}
                      style={{ "--host-accent": bc.accent } as React.CSSProperties}
                      onClick={() =>
                        onPatch({
                          byproductHostId: bc.id,
                          intelShock: null,
                          dualShockB: null,
                          championShockId: null,
                        })
                      }
                    >
                      <span className="host-sym">{bc.hostSymbol}</span>
                      <strong>{bc.hostIndustry}</strong>
                      <small>
                        → {bc.ripples.map((r) => r.companionMaterial).join(" · ")}
                      </small>
                    </button>
                  );
                })}
              </div>

              <div className="byproduct-slider-box">
                <div className="byproduct-slider-head">
                  <div>
                    <span className="sc-kicker">
                      Host Throughput Disruption Slider (Scenario Parameter)
                    </span>
                    <h3>
                      {byproductTrace.model.hostIndustry}: −
                      {byproductTrace.hostDropPct}% throughput scenario
                    </h3>
                  </div>
                  <strong className="sim-drop-val">
                    −{byproductTrace.hostDropPct}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  step={5}
                  aria-label="Host industry throughput drop percentage"
                  value={byproductTrace.hostDropPct}
                  onChange={(e) =>
                    onPatch({
                      byproductHostId: byproductTrace.model.id,
                      byproductDropPct: Number(e.target.value),
                    })
                  }
                />
                <div className="byproduct-fact-vs-sim">
                  <div className="bvs-fact">
                    <span className="bvs-tag fact">EMPIRICAL FACT</span>
                    <p>{byproductTrace.model.hostShareSummary}</p>
                    <small>{byproductTrace.model.methodologyNote}</small>
                    <CompactProvenance
                      provenance={byproductTrace.model.provenance}
                    />
                  </div>
                  <div className="bvs-sim">
                    <span className="bvs-tag sim">SCENARIO SIMULATION</span>
                    <p>{byproductTrace.simulatedCompanionShortfallNote}</p>
                    <small>
                      Exposed technologies ({byproductTrace.affectedTechIds.length}):{" "}
                      {byproductTrace.affectedTechIds
                        .map((id) => TECHNOLOGY_META_BY_ID[id]?.shortLabel ?? id)
                        .join(" · ")}{" "}
                      ({byproductTrace.affectedFacilities.length} upstream/midstream
                      facilities in scope)
                    </small>
                  </div>
                </div>
              </div>

              <div className="byproduct-ripples-grid">
                {byproductTrace.model.ripples.map((ripple) => (
                  <article
                    key={ripple.companionMaterial}
                    className={`byproduct-ripple-card sev-${ripple.impactSeverity}`}
                  >
                    <div className="ripple-head">
                      <strong>{ripple.companionMaterial}</strong>
                      <span className={`ripple-sev sev-${ripple.impactSeverity}`}>
                        {ripple.impactSeverity.toUpperCase()}
                      </span>
                    </div>
                    <div className="ripple-comp-fact">
                      {ripple.companionalityDisplay}
                    </div>
                    <p>{ripple.mechanism}</p>
                    <div className="ripple-tech-pills">
                      {ripple.affectedTechIds.map((tid) => {
                        const meta = TECHNOLOGY_META_BY_ID[tid];
                        if (!meta) return null;
                        return (
                          <button
                            key={tid}
                            type="button"
                            className="atlas-tech-pill"
                            style={{
                              borderColor: meta.accent,
                              color: meta.accent,
                            }}
                            onClick={() =>
                              onJumpToStage(
                                tid,
                                meta.defaultVariantId,
                                "chemical-refining",
                              )
                            }
                          >
                            <i style={{ background: meta.accent }} />
                            {meta.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {dominoTab === "tts" && (
            <div className="tts-scrubber-panel">
              <div className="sim-firewall-banner" role="note">
                <span className="sim-badge">SCENARIO SIMULATION</span>
                <p>{TTS_FRAMEWORK.firewallBanner}</p>
              </div>

              <div className="tts-timeline-stops" role="tablist" aria-label="Time-to-Survive timeline phase">
                {TTS_FRAMEWORK.phases.map((ph, idx) => {
                  const active = state.ttsPhase === idx;
                  const curvePt = ttsReadout.phaseCurve[idx];
                  return (
                    <button
                      key={ph.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`tts-stop-btn${active ? " active" : ""}`}
                      onClick={() => onPatch({ ttsPhase: idx })}
                    >
                      <span className="tts-stop-index">Phase {idx + 1}</span>
                      <strong>{ph.shortLabel}</strong>
                      <small>
                        Sim. Fulfillment: <b>{curvePt.fulfillmentPct}%</b>
                      </small>
                    </button>
                  );
                })}
              </div>

              <div className="tts-scrubber-range">
                <label>
                  <span>Scrub Time Horizon (Day 1 → Year 5)</span>
                  <strong>{ttsReadout.phase.label}</strong>
                </label>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  aria-label="Time-to-Survive phase scrubber"
                  value={state.ttsPhase}
                  onChange={(e) =>
                    onPatch({ ttsPhase: Number(e.target.value) })
                  }
                />
              </div>

              <div className="tts-main-grid">
                <div className="tts-readout-card">
                  <div className="tts-readout-top">
                    <span className="sim-badge">SCENARIO OUTPUT</span>
                    <span
                      className={`tts-risk-badge risk-${ttsReadout.simulatedLineStopRiskLabel.toLowerCase().replace(/[^a-z]+/g, "-")}`}
                    >
                      {ttsReadout.simulatedLineStopRiskLabel}
                    </span>
                  </div>
                  <h3>{ttsReadout.phase.title}</h3>
                  <div className="tts-curve-bars" aria-label="Simulated supply fulfillment across 4 phases">
                    {ttsReadout.phaseCurve.map((pt, idx) => (
                      <div
                        key={pt.phaseId}
                        className={`tts-bar-col${idx === state.ttsPhase ? " active" : ""}`}
                      >
                        <span className="tts-bar-val">{pt.fulfillmentPct}%</span>
                        <div className="tts-bar-track">
                          <i
                            style={{
                              height: `${pt.fulfillmentPct}%`,
                              background:
                                pt.fulfillmentPct < 40
                                  ? "#e86f59"
                                  : pt.fulfillmentPct < 75
                                    ? "#e5b663"
                                    : "#67c79a",
                            }}
                          />
                        </div>
                        <small>{pt.shortLabel}</small>
                      </div>
                    ))}
                  </div>
                  <p className="tts-mech-copy">{ttsReadout.phase.mechanism}</p>
                  <p className="tts-friction-copy">
                    <strong>Effective safety stock under hoarding:</strong>{" "}
                    {ttsReadout.effectiveInventoryWeeks} weeks ·{" "}
                    {ttsReadout.pipelineFrictionNote}
                  </p>
                  <div className="tts-academic-foot">
                    <span>{ttsReadout.phase.academicBasis}</span>
                    <CompactProvenance
                      provenance={ttsReadout.phase.provenance}
                    />
                  </div>
                </div>

                <div className="tts-params-card">
                  <div className="section-line">
                    <span className="sc-kicker">
                      <SlidersHorizontal size={12} aria-hidden="true" />{" "}
                      User-Adjustable Scenario Parameters
                    </span>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setTtsParams(TTS_FRAMEWORK.defaultParams)}
                    >
                      <RotateCcw size={12} /> Reset defaults
                    </button>
                  </div>
                  <label className="tts-slider-row">
                    <span>
                      Inventory Buffer Weeks{" "}
                      <b>{ttsParams.inventoryWeeks} wks</b>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={26}
                      step={1}
                      value={ttsParams.inventoryWeeks}
                      onChange={(e) =>
                        setTtsParams((p) => ({
                          ...p,
                          inventoryWeeks: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="tts-slider-row">
                    <span>
                      Panic Hoarding Multiplier{" "}
                      <b>{ttsParams.hoardingMultiplier.toFixed(2)}×</b>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.05}
                      value={ttsParams.hoardingMultiplier}
                      onChange={(e) =>
                        setTtsParams((p) => ({
                          ...p,
                          hoardingMultiplier: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="tts-slider-row">
                    <span>
                      Engineering Substitution Effectiveness{" "}
                      <b>{ttsParams.substitutionEffectivenessPct}%</b>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={ttsParams.substitutionEffectivenessPct}
                      onChange={(e) =>
                        setTtsParams((p) => ({
                          ...p,
                          substitutionEffectivenessPct: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="tts-slider-row">
                    <span>
                      Permitting &amp; Pipeline Delay Friction{" "}
                      <b>{ttsParams.pipelineDelayYears.toFixed(1)}×</b>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={4}
                      step={0.5}
                      value={ttsParams.pipelineDelayYears}
                      onChange={(e) =>
                        setTtsParams((p) => ({
                          ...p,
                          pipelineDelayYears: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <p className="tts-anchor-note">
                    Anchored to active shock context:{" "}
                    <strong>
                      {dualShockResult
                        ? `${dualShockResult.resultA.country} + ${dualShockResult.resultB.country} Dual-Shock`
                        : stressResult.preset?.shortLabel ??
                          `${stressResult.country} Shock`}
                    </strong>{" "}
                    (Peak{" "}
                    {dualShockResult
                      ? Math.max(
                          dualShockResult.resultA.peakStage?.sharePct ?? 80,
                          dualShockResult.resultB.peakStage?.sharePct ?? 80,
                        )
                      : stressResult.peakStage?.sharePct ?? 85}
                    % ·{" "}
                    {dualShockResult
                      ? dualShockResult.survivingStalled.length
                      : stressResult.exCountryAlternatives.stalled.length}{" "}
                    documented stalled projects).
                  </p>
                </div>
              </div>
            </div>
          )}

          {dominoTab === "wargame" && (
            <>
          <div className="dual-shock-presets-strip">
            <div className="dual-strip-head">
              <span className="sc-kicker">
                <Zap size={12} aria-hidden="true" /> Compound Dual-Shock
                Wargaming (Toggle 2 Simultaneous Shocks on 3D Earth)
              </span>
              {state.dualShockB && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onPatch({ dualShockB: null })}
                >
                  <X size={12} /> Clear 2nd shock
                </button>
              )}
            </div>
            <div className="dual-preset-row">
              {DUAL_SHOCK_PRESETS.map((dp) => {
                const active =
                  state.intelShock === dp.shockA &&
                  state.dualShockB === dp.shockB;
                return (
                  <button
                    key={dp.id}
                    type="button"
                    className={`stress-preset-chip dual-chip${active ? " active" : ""}`}
                    aria-pressed={active}
                    onClick={() =>
                      onPatch({
                        intelScope: "global",
                        intelDeck: "stress",
                        intelShock: dp.shockA,
                        dualShockB: active ? null : dp.shockB,
                        championShockId: null,
                        showShading: true,
                        showPlants: true,
                        showArcs: true,
                        autoRotate: false,
                      })
                    }
                  >
                    <strong>{dp.label}</strong>
                    <small>{dp.tagline}</small>
                  </button>
                );
              })}
            </div>
            <div className="dual-custom-row">
              <label className="dual-select-inline">
                <span>Shock A</span>
                <select
                  aria-label="Primary Shock A"
                  value={state.intelShock ?? "china-export-controls"}
                  onChange={(e) =>
                    onPatch({
                      intelScope: "global",
                      intelDeck: "stress",
                      intelShock: e.target.value,
                      championShockId: null,
                      showShading: true,
                      showPlants: true,
                      showArcs: true,
                    })
                  }
                >
                  {STRESS_TEST_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortLabel} ({p.country})
                    </option>
                  ))}
                </select>
              </label>
              <span className="dual-plus" aria-hidden="true">
                +
              </span>
              <label className="dual-select-inline">
                <span>Simultaneous Shock B (optional)</span>
                <select
                  aria-label="Simultaneous Shock B"
                  value={state.dualShockB ?? ""}
                  onChange={(e) =>
                    onPatch({
                      intelScope: "global",
                      intelDeck: "stress",
                      intelShock: state.intelShock ?? "china-export-controls",
                      dualShockB: e.target.value || null,
                      championShockId: null,
                      showShading: true,
                      showPlants: true,
                      showArcs: true,
                    })
                  }
                >
                  <option value="">None (Single Shock)</option>
                  {STRESS_TEST_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortLabel} ({p.country})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {dualShockResult && (
            <section
              className="dual-shock-report"
              aria-label="Compound Dual-Shock Overlap and Vanished Backups"
            >
              <div className="dual-report-head">
                <span className="stress-badge">
                  <Zap size={12} aria-hidden="true" /> COMPOUND DUAL-SHOCK ACTIVE
                </span>
                <h3>
                  {dualShockResult.resultA.country} +{" "}
                  {dualShockResult.resultB.country} Simultaneous Disruption
                </h3>
                <p>
                  Deterministic overlap across all {totalTechs} technologies:
                  ex-country backups that survived Shock A or B alone vanish
                  when both hubs go offline together.
                </p>
              </div>

              <div className="sc-kpi-strip">
                <div className="sc-kpi-card">
                  <span>Combined techs exposed</span>
                  <strong>
                    {dualShockResult.combinedAffectedTechIds.length} /{" "}
                    {totalTechs}
                  </strong>
                  <small>
                    {dualShockResult.combinedAffectedStages.length} combined
                    stages
                  </small>
                </div>
                <div className="sc-kpi-card">
                  <span>Overlapping stages (both A &amp; B)</span>
                  <strong>{dualShockResult.overlappingStages.length}</strong>
                  <small>Direct dual-hub compound exposure</small>
                </div>
                <div className="sc-kpi-card">
                  <span>Vanished ex-country backups</span>
                  <strong className="stalled-num">
                    {dualShockResult.vanishedBackups.length}
                  </strong>
                  <small>Eliminated backups sitting inside Shock A/B</small>
                </div>
                <div className="sc-kpi-card">
                  <span>Surviving operating plants</span>
                  <strong>{dualShockResult.survivingOperating.length}</strong>
                  <small>
                    +{dualShockResult.survivingPipeline.length} pipeline ·{" "}
                    {dualShockResult.survivingStalled.length} stalled
                  </small>
                </div>
              </div>

              {dualShockResult.overlappingStages.length > 0 && (
                <div className="dual-subblock">
                  <h4>
                    Overlapping Exposed Stages (
                    {dualShockResult.overlappingStages.length})
                  </h4>
                  <div className="dual-overlap-grid">
                    {dualShockResult.overlappingStages.map((ov) => (
                      <article key={ov.key} className="dual-overlap-card">
                        <div className="stress-stage-tags">
                          <span
                            className="atlas-tech-pill"
                            style={{
                              borderColor: ov.techAccent,
                              color: ov.techAccent,
                            }}
                          >
                            <i style={{ background: ov.techAccent }} />
                            {ov.techShortLabel}
                          </span>
                          <span className="sc-stage-pill">
                            S{ov.stageOrder} · {ov.stageShortName}
                          </span>
                        </div>
                        <div className="dual-ov-shares">
                          <span>
                            {dualShockResult.resultA.country}:{" "}
                            <b>{ov.exposureA.shareDisplay}</b>
                          </span>
                          <span>
                            {dualShockResult.resultB.country}:{" "}
                            <b>{ov.exposureB.shareDisplay}</b>
                          </span>
                        </div>
                        <button
                          type="button"
                          className="sc-fly-btn"
                          onClick={() =>
                            onJumpToStage(
                              ov.technologyId,
                              ov.defaultVariantId,
                              ov.stageId,
                            )
                          }
                        >
                          Inspect stage <ArrowRight size={12} />
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {dualShockResult.vanishedBackups.length > 0 && (
                <div className="dual-subblock vanished-block">
                  <h4>
                    <AlertTriangle size={14} aria-hidden="true" /> Vanishing
                    Ex-Country Backups ({dualShockResult.vanishedBackups.length}{" "}
                    eliminated plants)
                  </h4>
                  <div className="vanished-chips">
                    {dualShockResult.vanishedBackups.slice(0, 16).map((f) => (
                      <button
                        key={f.atlasKey}
                        type="button"
                        className="vanished-plant-pill"
                        onClick={() => locateOnGlobalEarth(f)}
                      >
                        <s>
                          {f.company} — {f.name}
                        </s>
                        <small>
                          {f.country} · {f.techShortLabel} S{f.stageOrder}
                        </small>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="stress-controls">
            <div className="stress-presets-block">
              <span className="sc-kicker">
                Verified 2025–2026 Disruption Scenarios (Live on 3D Earth Above)
              </span>
              <div className="stress-preset-chips">
                {STRESS_TEST_PRESETS.map((preset) => {
                  const active =
                    state.intelShock === preset.id ||
                    (!state.intelShock &&
                      preset.id === "china-export-controls" &&
                      stressResult.country === "China");
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`stress-preset-chip${active ? " active" : ""}`}
                      aria-pressed={active}
                      onClick={() => {
                        setAltTab("operating");
                        onPatch({
                          intelScope: "global",
                          intelDeck: "stress",
                          intelShock: preset.id,
                          intelCountry: preset.country,
                          supplyFacility: null,
                          showShading: true,
                          showPlants: true,
                          showArcs: true,
                          autoRotate: false,
                        });
                      }}
                    >
                      <strong>{preset.shortLabel}</strong>
                      <small>{preset.tag}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="stress-country-select">
              <span className="sc-kicker">Or stress-test any profiled economy</span>
              <select
                aria-label="Select country to stress-test"
                value={stressResult.country}
                onChange={(event) => {
                  setAltTab("operating");
                  const target = event.target.value;
                  onPatch({
                    intelScope: "global",
                    intelDeck: "stress",
                    intelShock: `country:${target}`,
                    intelCountry: target,
                    supplyFacility: null,
                    showShading: true,
                    showPlants: true,
                    showArcs: true,
                    autoRotate: false,
                  });
                }}
              >
                {countries.map((item) => (
                  <option key={item.country} value={item.country}>
                    {item.country}
                    {item.maxSharePct !== null
                      ? ` (peak ${item.maxSharePct}%)`
                      : ` (${item.facilityCount} plants)`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="stress-headline-card">
            <span className="stress-badge">
              <ShieldAlert size={13} aria-hidden="true" />
              {stressResult.preset
                ? stressResult.preset.tag
                : "Custom Economy Stress-Test"}
            </span>
            <h2>
              {stressResult.preset
                ? stressResult.preset.label
                : `${stressResult.country} Supply Disruption Exposure`}
            </h2>
            <p>
              {stressResult.preset
                ? stressResult.preset.contextNote
                : `Deterministic sweep across all ${totalTechs} technologies, ${totalStages} stages, and ${allFacilities.length} verified facilities showing every supply-chain chokepoint involving ${stressResult.country} and every documented ex-${stressResult.country} facility.`}
            </p>
            <div className="stress-quick-links">
              <button
                type="button"
                className="sc-action-btn"
                onClick={() =>
                  onPatch({
                    intelScope: "global",
                    intelDeck: "country",
                    intelCountry: stressResult.country,
                  })
                }
              >
                <Table2 size={13} /> Open {stressResult.country} {totalTechs}×6
                matrix
              </button>
              <button
                type="button"
                className="sc-action-btn"
                onClick={() =>
                  onPatch({
                    view: state.view === "both" ? "surface" : "both",
                  })
                }
              >
                <Globe2 size={13} />
                {state.view === "both"
                  ? "Single hemisphere"
                  : "Both sides (compare opposite hemisphere)"}
              </button>
            </div>
          </div>

          <div className="sc-kpi-strip">
            <div className="sc-kpi-card">
              <span>Exposed technologies</span>
              <strong>
                {stressResult.affectedTechIds.length} / {totalTechs}
              </strong>
              <small>
                {stressResult.affectedStages.length} affected supply stages
              </small>
            </div>
            <div className="sc-kpi-card">
              <span>Peak single-stage share</span>
              <strong>
                {stressResult.peakStage?.sharePct !== null &&
                stressResult.peakStage
                  ? `${stressResult.peakStage.sharePct}%`
                  : "Qualitative"}
              </strong>
              <small>
                {stressResult.peakStage
                  ? `${stressResult.peakStage.techShortLabel} · S${stressResult.peakStage.stageOrder}`
                  : "Facility-level exposure"}
              </small>
            </div>
            <div className="sc-kpi-card">
              <span>In-country named plants</span>
              <strong>{stressResult.inCountryFacilities.length}</strong>
              <small>
                {stressResult.affectedArcs.length} cross-border trade corridors
              </small>
            </div>
            <div className="sc-kpi-card">
              <span>Ex-{stressResult.country} alternatives</span>
              <strong>
                {stressResult.exCountryAlternatives.operating.length} operating
              </strong>
              <small>
                +{stressResult.exCountryAlternatives.pipeline.length}{" "}
                ramping/planned ·{" "}
                {stressResult.exCountryAlternatives.stalled.length} stalled
              </small>
            </div>
          </div>

          <div className="atlas-section-block">
            <div className="sc-block-head">
              <div>
                <span className="sc-kicker">
                  Civilization Exposure Matrix · Zero Synthetic Scores
                </span>
                <h3>
                  Affected stages across all {totalTechs} technologies (
                  {stressResult.affectedStages.length})
                </h3>
              </div>
            </div>
            <div className="stress-stage-list">
              {stressResult.affectedStages.map((item) => (
                <article key={item.key} className="stress-stage-row">
                  <div className="stress-stage-left">
                    <div className="stress-stage-tags">
                      <span
                        className="atlas-tech-pill"
                        style={{
                          borderColor: item.techAccent,
                          color: item.techAccent,
                        }}
                      >
                        <i style={{ background: item.techAccent }} />
                        {item.techShortLabel}
                      </span>
                      <span className="sc-stage-pill">
                        S{item.stageOrder} · {item.stageShortName}
                      </span>
                      {item.basis === "trade-benchmark" && (
                        <span className="atlas-basis-pill">
                          Trade benchmark
                        </span>
                      )}
                      {item.depthLevel && (
                        <span
                          className={`sc-furthest-pill sc-level-${item.depthLevel}`}
                        >
                          {DEPTH_LEVEL_LABELS[item.depthLevel]}
                        </span>
                      )}
                    </div>
                    <h4>{item.subsegmentLabel}</h4>
                    <p className="sc-scope-note">{item.provenance.scope}</p>
                    <CompactProvenance provenance={item.provenance} />
                  </div>
                  <div className="stress-stage-right">
                    <div className="stress-share-readout">
                      <strong>{item.shareDisplay}</strong>
                      <small>
                        {item.inCountryPlantCount} in-{stressResult.country} ·{" "}
                        {item.exCountryOperatingCount} operating alt ·{" "}
                        {item.exCountryPipelineCount} pipeline
                      </small>
                    </div>
                    {item.sharePct !== null && (
                      <div className="sc-share-track">
                        <i
                          style={{
                            width: `${Math.min(100, item.sharePct)}%`,
                            background:
                              item.sharePct >= 75
                                ? "#e86f59"
                                : item.sharePct >= 40
                                  ? "#e5b663"
                                  : item.stageAccent,
                          }}
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      className="sc-fly-btn"
                      onClick={() =>
                        onJumpToStage(
                          item.technologyId,
                          item.defaultVariantId,
                          item.stageId,
                        )
                      }
                    >
                      Inspect stage <ArrowRight size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="atlas-section-block">
            <div className="sc-block-head">
              <div>
                <span className="sc-kicker">
                  <Building2 size={13} aria-hidden="true" /> Supply
                  Diversification Reality
                </span>
                <h3>
                  Documented ex-{stressResult.country} facilities in affected
                  stages
                </h3>
              </div>
              <div className="sc-scope-toggle" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={altTab === "operating"}
                  className={altTab === "operating" ? "active" : ""}
                  onClick={() => setAltTab("operating")}
                >
                  Operating (
                  {stressResult.exCountryAlternatives.operating.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={altTab === "pipeline"}
                  className={altTab === "pipeline" ? "active" : ""}
                  onClick={() => setAltTab("pipeline")}
                >
                  Ramping / Building (
                  {stressResult.exCountryAlternatives.pipeline.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={altTab === "stalled"}
                  className={altTab === "stalled" ? "active" : ""}
                  onClick={() => setAltTab("stalled")}
                >
                  Stalled / Paused (
                  {stressResult.exCountryAlternatives.stalled.length})
                </button>
              </div>
            </div>

            {stressResult.preset?.alternativesNote && (
              <div className="atlas-callout-warn" role="note">
                <AlertTriangle size={16} aria-hidden="true" />
                <p>{stressResult.preset.alternativesNote}</p>
              </div>
            )}

            <div className="sc-plants-grid">
              {activeAltList.slice(0, 24).map((fac) => (
                <article key={fac.atlasKey} className="sc-plant-card">
                  <div className="sc-plant-top">
                    <div>
                      <span className="sc-plant-company">{fac.company}</span>
                      <h4>{fac.name}</h4>
                    </div>
                    <span className={`sc-op-state sc-op-${fac.facilityState}`}>
                      {FACILITY_STATE_LABELS[fac.facilityState]}
                    </span>
                  </div>
                  <div className="sc-plant-meta-row">
                    <span>
                      <MapPin size={12} aria-hidden="true" /> {fac.city},{" "}
                      {fac.country}
                    </span>
                    <span
                      className="atlas-tech-pill"
                      style={{
                        borderColor: fac.techAccent,
                        color: fac.techAccent,
                      }}
                    >
                      <i style={{ background: fac.techAccent }} />
                      {fac.techShortLabel}
                    </span>
                    <span className="sc-stage-pill">
                      S{fac.stageOrder} · {fac.stageShortName}
                    </span>
                  </div>
                  <dl className="sc-plant-facts">
                    <div>
                      <dt>Product form</dt>
                      <dd>{fac.productForm}</dd>
                    </div>
                    <div>
                      <dt>Verified capacity</dt>
                      <dd>
                        <strong>{fac.capacity.display}</strong>
                      </dd>
                    </div>
                  </dl>
                  <p className="sc-plant-notes">{fac.notes}</p>
                  <div className="sc-plant-footer">
                    <CompactProvenance provenance={fac.capacity.provenance} />
                    <button
                      type="button"
                      className="sc-fly-btn"
                      onClick={() => locateOnGlobalEarth(fac)}
                    >
                      Fly to plant <ArrowRight size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {activeAltList.length === 0 && (
              <p className="empty">
                No ex-{stressResult.country} facilities are documented in this
                operational category for the affected stages.
              </p>
            )}
          </div>

          {stressEscapeHatches.length > 0 && (
            <div className="atlas-section-block">
              <div className="sc-block-head">
                <div>
                  <span className="sc-kicker">
                    <Wrench size={13} aria-hidden="true" /> CTO &amp; Systems
                    Engineer · Redesign Escape Hatches
                  </span>
                  <h3>
                    Verified material &amp; architecture substitutions for{" "}
                    {stressResult.country}-exposed chains (
                    {stressEscapeHatches.length})
                  </h3>
                </div>
              </div>
              <div className="escape-grid">
                {stressEscapeHatches.map((sub) => {
                  const techMeta = TECHNOLOGY_META_BY_ID[sub.technologyId];
                  return (
                    <article key={sub.id} className="escape-card">
                      <div className="escape-card-head">
                        <div className="escape-card-tags">
                          {techMeta && (
                            <span
                              className="atlas-tech-pill"
                              style={{
                                borderColor: techMeta.accent,
                                color: techMeta.accent,
                              }}
                            >
                              <i style={{ background: techMeta.accent }} />
                              {techMeta.shortLabel}
                            </span>
                          )}
                          <span className={`escape-maturity mat-${sub.maturity}`}>
                            {MATURITY_LABELS[sub.maturity]}
                          </span>
                        </div>
                        <span className="escape-bypass">
                          Bypasses: {sub.chokepointBypassed}
                        </span>
                      </div>
                      <h4>
                        <span>{sub.baseline}</span>
                        <ArrowRight size={13} aria-hidden="true" />
                        <strong>{sub.alternative}</strong>
                      </h4>
                      <div className="escape-metric-pill">
                        {sub.keyMetricDisplay}
                      </div>
                      <dl className="escape-tradeoffs">
                        <div>
                          <dt>Material trade-off</dt>
                          <dd>{sub.materialTradeOff}</dd>
                        </div>
                        <div>
                          <dt>Performance &amp; system trade-off</dt>
                          <dd>{sub.performanceTradeOff}</dd>
                        </div>
                      </dl>
                      <div className="escape-card-foot">
                        <CompactProvenance provenance={sub.provenance} />
                        {techMeta && (
                          <button
                            type="button"
                            className="sc-fly-btn"
                            onClick={() =>
                              onJumpToStage(
                                sub.technologyId,
                                techMeta.defaultVariantId,
                                "chemical-refining",
                              )
                            }
                          >
                            Open {techMeta.shortLabel}{" "}
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      )}

      {/* ============ DECK 2A: HIDDEN CHAMPIONS & SINGLE-ASSET SINGULARITIES (32) ============ */}
      {activeDeck === "champions" && (
        <div className="atlas-panel uid-panel">
          <div className="champions-hero-bar">
            <div>
              <span className="sc-kicker champion-kicker">
                <Crown size={13} aria-hidden="true" /> Accidental Monopolists
                &amp; Single-Asset Physical Singularities
              </span>
              <h2>
                {HIDDEN_CHAMPIONS.length} Hidden Champions Behind Modern
                Civilization
              </h2>
              <p className="sc-subtitle">
                Primary-sourced companies and single physical assets that
                quietly bottleneck AI chips, jetliners, subsea cables, grids,
                robots, and quantum cryostats. Toggle any gold pin on the 3D
                Earth or launch a 1-click Single-Company Shock.
              </p>
            </div>
            <button
              type="button"
              className={`sc-action-btn${state.showHiddenChampions ? " active" : ""}`}
              aria-pressed={state.showHiddenChampions}
              onClick={() =>
                onPatch({
                  showHiddenChampions: !state.showHiddenChampions,
                  autoRotate: false,
                })
              }
            >
              <Crown size={14} /> 3D Earth Pins:{" "}
              {state.showHiddenChampions ? "ON" : "OFF"}
            </button>
          </div>

          <div className="atlas-filter-bar">
            <div
              className="atlas-tech-chips"
              role="group"
              aria-label="Filter Hidden Champions by category"
            >
              <button
                type="button"
                className={champCategory === "all" ? "active" : ""}
                aria-pressed={champCategory === "all"}
                onClick={() => setChampCategory("all")}
              >
                All {HIDDEN_CHAMPIONS.length} Champions
              </button>
              {(
                Object.entries(HIDDEN_CHAMPION_CATEGORY_LABELS) as Array<
                  [HiddenChampionCategory, string]
                >
              ).map(([catId, label]) => {
                const count = HIDDEN_CHAMPIONS.filter(
                  (c) => c.category === catId,
                ).length;
                return (
                  <button
                    key={catId}
                    type="button"
                    className={champCategory === catId ? "active" : ""}
                    aria-pressed={champCategory === catId}
                    onClick={() =>
                      setChampCategory(champCategory === catId ? "all" : catId)
                    }
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="atlas-reality-row">
              <div className="atlas-inline-controls">
                <select
                  aria-label="Filter champions by technology"
                  value={champTech}
                  onChange={(e) => setChampTech(e.target.value)}
                >
                  <option value="all">All {totalTechs} technologies</option>
                  {TECHNOLOGY_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter champions by invisible vulnerability badge"
                  value={champBadge}
                  onChange={(e) =>
                    setChampBadge(e.target.value as "all" | InvisibleBadgeId)
                  }
                >
                  <option value="all">All 6 Invisible Badges</option>
                  {INVISIBLE_BADGES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <label className="sc-plant-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Filter TOTO, Ajinomoto, CoorsTek, 65k-ton…"
                    value={champQuery}
                    onChange={(e) => setChampQuery(e.target.value)}
                  />
                </label>
              </div>
              <span className="champ-count-meta">
                Showing {filteredChampions.length} of {HIDDEN_CHAMPIONS.length}
              </span>
            </div>
          </div>

          <div className="champions-grid">
            {filteredChampions.map((hc) => {
              const isSelected = state.selectedChampion === hc.id;
              const isShocked = state.championShockId === hc.id;
              return (
                <article
                  key={hc.id}
                  className={`champion-card${isSelected ? " selected" : ""}${isShocked ? " shocked" : ""}`}
                >
                  <div className="champion-card-top">
                    <div>
                      <span className={`champ-cat-tag cat-${hc.category}`}>
                        {HIDDEN_CHAMPION_CATEGORY_LABELS[hc.category]}
                      </span>
                      <h3>{hc.company}</h3>
                    </div>
                    <span className="champ-loc">
                      <MapPin size={11} aria-hidden="true" /> {hc.hqCity},{" "}
                      {hc.country}
                    </span>
                  </div>

                  <div className="champion-flip-box">
                    <div className="champ-flip-side public">
                      <span>Public Identity</span>
                      <strong>{hc.publicIdentity}</strong>
                    </div>
                    <div className="champ-flip-arrow" aria-hidden="true">
                      →
                    </div>
                    <div className="champ-flip-side secret">
                      <span>Secret Chokepoint</span>
                      <strong>{hc.secretChokepoint}</strong>
                    </div>
                  </div>

                  <div className="champ-share-pill">{hc.shareDisplay}</div>
                  <p className="champ-why">{hc.whyIrreplaceable}</p>

                  <div className="champ-tags-row">
                    {hc.affectedTechIds.map((tid) => {
                      const meta = TECHNOLOGY_META_BY_ID[tid];
                      if (!meta) return null;
                      return (
                        <span
                          key={tid}
                          className="atlas-tech-pill"
                          style={{
                            borderColor: meta.accent,
                            color: meta.accent,
                          }}
                        >
                          <i style={{ background: meta.accent }} />
                          {meta.shortLabel}
                        </span>
                      );
                    })}
                    {hc.vulnerabilityBadges.map((bId) => {
                      const b = INVISIBLE_BADGES.find((x) => x.id === bId);
                      if (!b) return null;
                      return (
                        <span
                          key={b.id}
                          className="inv-badge-pill compact"
                          style={{ borderColor: b.color, color: b.color }}
                        >
                          {b.shortLabel}
                        </span>
                      );
                    })}
                  </div>

                  <div className="champ-card-foot">
                    <CompactProvenance provenance={hc.provenance} />
                    <div className="champ-card-actions">
                      <button
                        type="button"
                        className="sc-fly-btn"
                        onClick={() => {
                          onPatch({
                            intelScope: "global",
                            showHiddenChampions: true,
                            selectedChampion: hc.id,
                            championShockId: null,
                            autoRotate: false,
                          });
                          scrollToGlobeTop(state.reducedMotion);
                        }}
                      >
                        <Globe2 size={12} /> Locate
                      </button>
                      <button
                        type="button"
                        className={`sc-fly-btn shock-btn${isShocked ? " active" : ""}`}
                        aria-pressed={isShocked}
                        onClick={() => {
                          onPatch({
                            intelScope: "global",
                            showHiddenChampions: true,
                            selectedChampion: hc.id,
                            championShockId: isShocked ? null : hc.id,
                            intelShock: null,
                            dualShockB: null,
                            showShading: true,
                            showPlants: true,
                            showArcs: true,
                            autoRotate: false,
                          });
                          if (!isShocked) scrollToGlobeTop(state.reducedMotion);
                        }}
                      >
                        <ShieldAlert size={12} />
                        {isShocked ? "Stop Shock" : "Single-Company Shock"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {filteredChampions.length === 0 && (
            <p className="empty">
              No Hidden Champions match the active filters.
            </p>
          )}
        </div>
      )}

      {/* ============ DECK 2B: HEAD-TO-HEAD ECONOMY DUEL (SYNCED TO ONE 3D EARTH) ============ */}
      {activeDeck === "duel" && (
        <div className="atlas-panel uid-panel">
          <div className="duel-controls">
            <div className="stress-presets-block">
              <span className="sc-kicker">
                Head-to-Head Economy Duel · Live Cyan vs. Coral Overlay on 3D
                Earth
              </span>
              <div className="stress-preset-chips">
                {ECONOMY_DUEL_PRESETS.map((preset) => {
                  const active =
                    state.duelCountryA === preset.countryA &&
                    state.duelCountryB === preset.countryB;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`stress-preset-chip${active ? " active" : ""}`}
                      aria-pressed={active}
                      onClick={() =>
                        onPatch({
                          intelScope: "global",
                          intelDeck: "duel",
                          intelShock: null,
                          duelCountryA: preset.countryA,
                          duelCountryB: preset.countryB,
                          showShading: true,
                          showPlants: true,
                          showArcs: true,
                          autoRotate: false,
                        })
                      }
                    >
                      <strong>{preset.label}</strong>
                      <small>{preset.tagline}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="duel-selectors-row">
              <label className="duel-select duel-side-a">
                <span>
                  <i className="duel-dot side-a" /> Economy A (Cyan)
                </span>
                <select
                  aria-label="Select Economy A"
                  value={state.duelCountryA}
                  onChange={(e) =>
                    onPatch({
                      intelScope: "global",
                      intelDeck: "duel",
                      intelShock: null,
                      duelCountryA: e.target.value,
                      autoRotate: false,
                    })
                  }
                >
                  {duelEconomies.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="duel-swap-btn"
                title="Swap Economy A and Economy B"
                onClick={() =>
                  onPatch({
                    duelCountryA: state.duelCountryB,
                    duelCountryB: state.duelCountryA,
                    autoRotate: false,
                  })
                }
              >
                <ArrowLeftRight size={15} aria-hidden="true" />
                <span>Swap</span>
              </button>

              <label className="duel-select duel-side-b">
                <span>
                  <i className="duel-dot side-b" /> Economy B (Coral)
                </span>
                <select
                  aria-label="Select Economy B"
                  value={state.duelCountryB}
                  onChange={(e) =>
                    onPatch({
                      intelScope: "global",
                      intelDeck: "duel",
                      intelShock: null,
                      duelCountryB: e.target.value,
                      autoRotate: false,
                    })
                  }
                >
                  {duelEconomies.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="sc-action-btn"
                onClick={() =>
                  onPatch({
                    view: state.view === "both" ? "surface" : "both",
                  })
                }
              >
                <Globe2 size={13} />
                {state.view === "both"
                  ? "Single hemisphere"
                  : "Both sides"}
              </button>
            </div>
          </div>

          <div className="duel-scoreboard">
            <div className="duel-side-card side-a">
              <span className="duel-side-kicker">
                <i className="duel-dot side-a" /> Economy A
              </span>
              <h3>{duelResult.countryA}</h3>
              <dl>
                <div>
                  <dt>Dominant stages</dt>
                  <dd>{duelResult.silhouetteA.dominantStageCount}</dd>
                </div>
                <div>
                  <dt>Major stages</dt>
                  <dd>{duelResult.silhouetteA.majorStageCount}</dd>
                </div>
                <div>
                  <dt>Active techs</dt>
                  <dd>
                    {duelResult.silhouetteA.technologiesActive} / {totalTechs}
                  </dd>
                </div>
                <div>
                  <dt>Named plants</dt>
                  <dd>
                    {duelResult.countsA.total}{" "}
                    <small>
                      ({duelResult.countsA.operating} op ·{" "}
                      {duelResult.countsA.pipeline} pipe ·{" "}
                      {duelResult.countsA.stalled} stalled)
                    </small>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="duel-center-tally">
              <span className="sc-kicker">{totalStages}-Stage Depth Tally</span>
              <div className="duel-tally-score">
                <strong className="side-a">
                  {duelResult.totalStagesALeads}
                </strong>
                <span>vs</span>
                <strong className="side-b">
                  {duelResult.totalStagesBLeads}
                </strong>
              </div>
              <small>
                {duelResult.totalTiedStages} tied ·{" "}
                {duelResult.sharpGapStages.length} sharp depth gaps (≥2 tiers)
              </small>
              <small>{duelResult.linkingArcs.length} linked trade arcs</small>
            </div>

            <div className="duel-side-card side-b">
              <span className="duel-side-kicker">
                <i className="duel-dot side-b" /> Economy B
              </span>
              <h3>{duelResult.countryB}</h3>
              <dl>
                <div>
                  <dt>Dominant stages</dt>
                  <dd>{duelResult.silhouetteB.dominantStageCount}</dd>
                </div>
                <div>
                  <dt>Major stages</dt>
                  <dd>{duelResult.silhouetteB.majorStageCount}</dd>
                </div>
                <div>
                  <dt>Active techs</dt>
                  <dd>
                    {duelResult.silhouetteB.technologiesActive} / {totalTechs}
                  </dd>
                </div>
                <div>
                  <dt>Named plants</dt>
                  <dd>
                    {duelResult.countsB.total}{" "}
                    <small>
                      ({duelResult.countsB.operating} op ·{" "}
                      {duelResult.countsB.pipeline} pipe ·{" "}
                      {duelResult.countsB.stalled} stalled)
                    </small>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {duelResult.sharpGapStages.length > 0 && (
            <div className="atlas-section-block">
              <div className="sc-block-head">
                <div>
                  <span className="sc-kicker">
                    Widest Value-Chain Asymmetries (≥2 Depth Tiers Apart)
                  </span>
                  <h3>
                    Jump straight to any mismatched stage (
                    {duelResult.sharpGapStages.length})
                  </h3>
                </div>
              </div>
              <div className="duel-gaps-strip">
                {duelResult.sharpGapStages.slice(0, 12).map((gap) => {
                  const winner =
                    gap.leader === "A"
                      ? duelResult.countryA
                      : duelResult.countryB;
                  return (
                    <button
                      key={`${gap.technologyId}:${gap.stageId}`}
                      type="button"
                      className={`duel-gap-chip leader-${gap.leader.toLowerCase()}`}
                      onClick={() =>
                        onJumpToStage(
                          gap.technologyId,
                          gap.defaultVariantId,
                          gap.stageId,
                        )
                      }
                    >
                      <span className="duel-gap-head">
                        <strong>
                          {gap.techShortLabel} · S{gap.stageOrder}
                        </strong>
                        <em>{winner}</em>
                      </span>
                      <small>
                        {DEPTH_LEVEL_LABELS[gap.levelA]} vs.{" "}
                        {DEPTH_LEVEL_LABELS[gap.levelB]}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="atlas-section-block">
            <div className="sc-block-head">
              <div>
                <span className="sc-kicker">
                  {totalTechs} Technologies × 6 Supply-Chain Stages · Click Any
                  Cell to Inspect on 3D Earth
                </span>
                <h3>
                  {duelResult.countryA} vs. {duelResult.countryB} Matrix
                </h3>
              </div>
            </div>
            <div className="sc-depth-table-wrap">
              <table className="sc-depth-table duel-table">
                <thead>
                  <tr>
                    <th scope="col">Technology</th>
                    <th scope="col">Plants (A / B)</th>
                    <th scope="col">S1 · Extraction</th>
                    <th scope="col">S2 · Refining</th>
                    <th scope="col">S3 · Midstream</th>
                    <th scope="col">S4 · Components</th>
                    <th scope="col">S5 · Systems</th>
                    <th scope="col">S6 · Recycling</th>
                  </tr>
                </thead>
                <tbody>
                  {duelResult.rows.map((row) => (
                    <tr key={row.technologyId}>
                      <th scope="row">
                        <button
                          type="button"
                          className="silhouette-tech-btn"
                          onClick={() =>
                            onJumpToStage(
                              row.technologyId,
                              row.defaultVariantId,
                              row.stages[0].stageId,
                            )
                          }
                        >
                          <i style={{ background: row.techAccent }} />
                          <span>
                            <strong>{row.techShortLabel}</strong>
                            <small>
                              Edge {row.aLeadsCount}–{row.bLeadsCount}
                            </small>
                          </span>
                        </button>
                      </th>
                      <td className="duel-plants-cell">
                        <strong className="side-a">{row.facilitiesA}</strong>
                        <span>/</span>
                        <strong className="side-b">{row.facilitiesB}</strong>
                      </td>
                      {row.stages.map((cell) => (
                        <td key={cell.stageId}>
                          <button
                            type="button"
                            className={`duel-cell adv-${cell.advantage.toLowerCase()}${cell.sharpGap ? " sharp-gap" : ""}`}
                            title={`${row.techShortLabel} S${cell.stageOrder} (${cell.stageShortName}) — ${duelResult.countryA}: ${DEPTH_LEVEL_LABELS[cell.levelA]} (${cell.metricA}) vs. ${duelResult.countryB}: ${DEPTH_LEVEL_LABELS[cell.levelB]} (${cell.metricB})`}
                            onClick={() =>
                              onJumpToStage(
                                row.technologyId,
                                row.defaultVariantId,
                                cell.stageId,
                              )
                            }
                          >
                            <span className="duel-cell-row side-a">
                              <b>A</b> {DEPTH_LEVEL_LABELS[cell.levelA]}
                            </span>
                            <span className="duel-cell-row side-b">
                              <b>B</b> {DEPTH_LEVEL_LABELS[cell.levelB]}
                            </span>
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ DECK 3: ALL-149-PLANTS DIRECTORY (SYNCED TO BIG 3D EARTH) ============ */}
      {activeDeck === "plants" && (
        <div className="atlas-panel uid-panel">
          <div className="atlas-filter-bar">
            <div
              className="atlas-tech-chips"
              role="group"
              aria-label="Filter 3D Earth and directory by technology"
            >
              <button
                type="button"
                className={state.intelTechFilter === "all" ? "active" : ""}
                aria-pressed={state.intelTechFilter === "all"}
                onClick={() => onPatch({ intelTechFilter: "all" })}
              >
                All {totalTechs} technologies ({allFacilities.length})
              </button>
              {TECHNOLOGY_META.map((tech) => {
                const count = allFacilities.filter(
                  (f) => f.technologyId === tech.id,
                ).length;
                return (
                  <button
                    key={tech.id}
                    type="button"
                    className={
                      state.intelTechFilter === tech.id ? "active" : ""
                    }
                    aria-pressed={state.intelTechFilter === tech.id}
                    onClick={() =>
                      onPatch({
                        intelTechFilter:
                          state.intelTechFilter === tech.id ? "all" : tech.id,
                      })
                    }
                  >
                    <i style={{ background: tech.accent }} />
                    {tech.shortLabel} ({count})
                  </button>
                );
              })}
            </div>

            <div className="atlas-reality-row">
              <div
                className="sc-scope-toggle"
                role="group"
                aria-label="Filter by operational reality"
              >
                <button
                  type="button"
                  className={state.intelPlantFilter === "all" ? "active" : ""}
                  aria-pressed={state.intelPlantFilter === "all"}
                  onClick={() => onPatch({ intelPlantFilter: "all" })}
                >
                  All states ({globalCounts.total})
                </button>
                <button
                  type="button"
                  className={
                    state.intelPlantFilter === "operating" ? "active" : ""
                  }
                  aria-pressed={state.intelPlantFilter === "operating"}
                  onClick={() => onPatch({ intelPlantFilter: "operating" })}
                >
                  Operating ({globalCounts.operating})
                </button>
                <button
                  type="button"
                  className={
                    state.intelPlantFilter === "pipeline" ? "active" : ""
                  }
                  aria-pressed={state.intelPlantFilter === "pipeline"}
                  onClick={() => onPatch({ intelPlantFilter: "pipeline" })}
                >
                  Ramping / Building ({globalCounts.pipeline})
                </button>
                <button
                  type="button"
                  className={`stalled-filter${state.intelPlantFilter === "stalled" ? " active" : ""}`}
                  aria-pressed={state.intelPlantFilter === "stalled"}
                  onClick={() => onPatch({ intelPlantFilter: "stalled" })}
                >
                  Stalled / Paused ({globalCounts.stalled})
                </button>
              </div>

              <div className="atlas-inline-controls">
                <select
                  aria-label="Filter by stage tier"
                  value={state.intelStageOrder}
                  onChange={(e) =>
                    onPatch({
                      intelStageOrder:
                        e.target.value === "all"
                          ? "all"
                          : Number(e.target.value),
                    })
                  }
                >
                  <option value="all">All stages (S1–S6)</option>
                  <option value="1">Stage 1 · Extraction</option>
                  <option value="2">Stage 2 · Chemical refining</option>
                  <option value="3">Stage 3 · Midstream &amp; alloys</option>
                  <option value="4">Stage 4 · Components &amp; fabs</option>
                  <option value="5">Stage 5 · Final systems</option>
                  <option value="6">Stage 6 · Recycling &amp; EoL</option>
                </select>
                <label className="sc-plant-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Filter plant, company, country…"
                    value={plantQuery}
                    onChange={(e) => setPlantQuery(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="atlas-section-block">
            <div className="sc-block-head">
              <div>
                <span className="sc-kicker">
                  Live-Synced With the 3D Earth Above
                </span>
                <h3>
                  Showing {filteredFacilities.length} of {allFacilities.length}{" "}
                  named plants
                  {state.intelPlantFilter === "stalled"
                    ? " · Care & Maintenance / Paused Reality"
                    : ""}
                </h3>
              </div>
            </div>
            <div className="sc-plants-grid">
              {filteredFacilities.map((fac) => (
                <article
                  key={fac.atlasKey}
                  className={`sc-plant-card${state.supplyFacility === fac.atlasKey ? " selected" : ""}`}
                >
                  <div className="sc-plant-top">
                    <div>
                      <span className="sc-plant-company">{fac.company}</span>
                      <h4>{fac.name}</h4>
                    </div>
                    <span className={`sc-op-state sc-op-${fac.facilityState}`}>
                      {FACILITY_STATE_LABELS[fac.facilityState]}
                    </span>
                  </div>
                  <div className="sc-plant-meta-row">
                    <span>
                      <MapPin size={12} aria-hidden="true" /> {fac.city},{" "}
                      {fac.country}
                    </span>
                    <span
                      className="atlas-tech-pill"
                      style={{
                        borderColor: fac.techAccent,
                        color: fac.techAccent,
                      }}
                    >
                      <i style={{ background: fac.techAccent }} />
                      {fac.techShortLabel}
                    </span>
                    <span className="sc-stage-pill">
                      S{fac.stageOrder} · {fac.stageShortName}
                    </span>
                  </div>
                  <dl className="sc-plant-facts">
                    <div>
                      <dt>Product form</dt>
                      <dd>{fac.productForm}</dd>
                    </div>
                    <div>
                      <dt>Verified capacity</dt>
                      <dd>
                        <strong>{fac.capacity.display}</strong>
                      </dd>
                    </div>
                  </dl>
                  <p className="sc-plant-notes">{fac.notes}</p>
                  <div className="sc-plant-footer">
                    <CompactProvenance provenance={fac.capacity.provenance} />
                    <button
                      type="button"
                      className="sc-fly-btn"
                      onClick={() => locateOnGlobalEarth(fac)}
                    >
                      Fly to plant <ArrowRight size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {filteredFacilities.length === 0 && (
              <p className="empty">
                No named plants match the active filters.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ============ DECK 4: 54-STAGE CONCENTRATION LEADERBOARD + POLICY CEILINGS + 2030F HORIZON ============ */}
      {activeDeck === "leaderboard" && (
        <div className="atlas-panel uid-panel">
          <div className="policy-crma-banner">
            <div className="policy-crma-head">
              <div>
                <span className="sc-kicker">
                  <ShieldCheck size={13} aria-hidden="true" /> CEO &amp; Policy
                  Strategist · Statutory Ceilings &amp; 2030F Pipeline Horizon
                </span>
                <h3>
                  {crmaSummary.breachingGlobalStages.length} of{" "}
                  {crmaSummary.breachingGlobalStages.length +
                    crmaSummary.compliantGlobalStages.length}{" "}
                  quantified global stages exceed the EU CRMA 65% single-country
                  ceiling
                </h3>
              </div>
              <div className="policy-crma-controls">
                <button
                  type="button"
                  className={`sc-action-btn${state.showCrmaCeiling ? " crma-active" : ""}`}
                  aria-pressed={state.showCrmaCeiling}
                  onClick={() =>
                    onPatch({ showCrmaCeiling: !state.showCrmaCeiling })
                  }
                >
                  <ShieldCheck size={13} />
                  EU CRMA 65% Cap: {state.showCrmaCeiling ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  className={`sc-action-btn${lbOnlyBreaches ? " crma-breach-active" : ""}`}
                  aria-pressed={lbOnlyBreaches}
                  onClick={() => {
                    setLbOnlyBreaches((v) => !v);
                    if (state.horizonMode !== "actual-2025") {
                      onPatch({ horizonMode: "actual-2025" });
                    }
                  }}
                >
                  Only &gt;65% Breaches (
                  {crmaSummary.breachingGlobalStages.length})
                </button>
                <div
                  className="sc-horizon-toggle"
                  role="group"
                  aria-label="Time horizon toggle"
                >
                  <button
                    type="button"
                    className={
                      state.horizonMode === "actual-2025" ? "active" : ""
                    }
                    aria-pressed={state.horizonMode === "actual-2025"}
                    onClick={() => onPatch({ horizonMode: "actual-2025" })}
                  >
                    2025 Actual
                  </button>
                  <button
                    type="button"
                    className={
                      state.horizonMode === "pipeline-2030f" ? "active" : ""
                    }
                    aria-pressed={state.horizonMode === "pipeline-2030f"}
                    onClick={() => onPatch({ horizonMode: "pipeline-2030f" })}
                  >
                    <CalendarClock size={12} aria-hidden="true" /> 2030F
                    Pipeline ({PIPELINE_HORIZON_ENTRIES.length})
                  </button>
                </div>
              </div>
            </div>

            <div className="policy-benchmark-grid">
              {POLICY_BENCHMARKS.map((bm) => (
                <article key={bm.id} className="policy-benchmark-card">
                  <div className="policy-bm-top">
                    <span className="policy-bm-juris">{bm.jurisdiction}</span>
                    <strong>
                      {bm.direction === "max" ? "≤" : "≥"}
                      {bm.thresholdPct}% ({bm.horizonYear})
                    </strong>
                  </div>
                  <h4>{bm.shortLabel}</h4>
                  <p>{bm.summary}</p>
                  <CompactProvenance provenance={bm.provenance} />
                </article>
              ))}
            </div>
          </div>

          <div className="atlas-filter-bar">
            <div className="atlas-reality-row">
              {state.horizonMode === "actual-2025" ? (
                <div
                  className="sc-scope-toggle"
                  role="group"
                  aria-label="Filter leaderboard by basis"
                >
                  <button
                    type="button"
                    className={lbBasis === "all" && !lbOnlyBreaches ? "active" : ""}
                    onClick={() => {
                      setLbBasis("all");
                      setLbOnlyBreaches(false);
                    }}
                  >
                    All {leaderboard.length} stages
                  </button>
                  <button
                    type="button"
                    className={
                      lbBasis === "global-share" && !lbOnlyBreaches
                        ? "active"
                        : ""
                    }
                    onClick={() => {
                      setLbBasis("global-share");
                      setLbOnlyBreaches(false);
                    }}
                  >
                    Global shares (
                    {
                      leaderboard.filter((e) => e.basis === "global-share")
                        .length
                    }
                    )
                  </button>
                  <button
                    type="button"
                    className={lbBasis === "trade-benchmark" ? "active" : ""}
                    onClick={() => {
                      setLbBasis("trade-benchmark");
                      setLbOnlyBreaches(false);
                    }}
                  >
                    Trade benchmarks (
                    {
                      leaderboard.filter((e) => e.basis === "trade-benchmark")
                        .length
                    }
                    )
                  </button>
                  <button
                    type="button"
                    className={lbBasis === "qualitative" ? "active" : ""}
                    onClick={() => {
                      setLbBasis("qualitative");
                      setLbOnlyBreaches(false);
                    }}
                  >
                    Qualitative / N/D (
                    {leaderboard.filter((e) => e.basis === "qualitative").length}
                    )
                  </button>
                </div>
              ) : (
                <div className="horizon-mode-note">
                  <CalendarClock size={14} aria-hidden="true" />
                  <span>
                    Comparing reported/estimated <strong>2025 Actual</strong>{" "}
                    concentration against primary-sourced{" "}
                    <strong>2030F / 2032F / 2035F Announced Pipeline</strong>{" "}
                    projections (IEA GCMO 2026, IEA GEVO 2025, IEA GHR 2026,
                    SIA/BCG 2024). Specialized chains without official 2030
                    country shares are explicitly marked{" "}
                    <strong>Not disclosed</strong>.
                  </span>
                </div>
              )}

              <div className="atlas-inline-controls">
                <select
                  aria-label="Filter leaderboard by technology"
                  value={lbTech}
                  onChange={(e) => setLbTech(e.target.value)}
                >
                  <option value="all">All {totalTechs} technologies</option>
                  {TECHNOLOGY_META.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter leaderboard by stage"
                  value={lbStageOrder}
                  onChange={(e) =>
                    setLbStageOrder(
                      e.target.value === "all" ? "all" : Number(e.target.value),
                    )
                  }
                >
                  <option value="all">All stages (S1–S6)</option>
                  <option value="1">Stage 1 · Extraction</option>
                  <option value="2">Stage 2 · Refining</option>
                  <option value="3">Stage 3 · Midstream</option>
                  <option value="4">Stage 4 · Components &amp; fabs</option>
                  <option value="5">Stage 5 · Final systems</option>
                  <option value="6">Stage 6 · Recycling</option>
                </select>
              </div>
            </div>
          </div>

          {state.horizonMode === "pipeline-2030f" ? (
            <div className="horizon-compare-grid">
              {filteredHorizon.map((entry) => {
                const techMeta = TECHNOLOGY_META_BY_ID[entry.technologyId];
                const actualBreach =
                  entry.actual2025Pct !== null &&
                  entry.actual2025Pct > EU_CRMA_CEILING_PCT;
                const projBreach =
                  entry.projectedPct !== null &&
                  entry.projectedPct > EU_CRMA_CEILING_PCT;
                return (
                  <article
                    key={entry.id}
                    className={`horizon-compare-card${entry.projectedStatus === "not-disclosed" ? " is-nd" : ""}`}
                  >
                    <div className="stress-stage-tags">
                      {techMeta && (
                        <span
                          className="atlas-tech-pill"
                          style={{
                            borderColor: techMeta.accent,
                            color: techMeta.accent,
                          }}
                        >
                          <i style={{ background: techMeta.accent }} />
                          {techMeta.shortLabel}
                        </span>
                      )}
                      <span className="sc-stage-pill">
                        S{entry.stageOrder} · {entry.leaderCountry}
                      </span>
                      {state.showCrmaCeiling && projBreach && (
                        <span className="crma-breach-badge">
                          Still &gt;65% in {entry.horizonLabel}
                        </span>
                      )}
                      {state.showCrmaCeiling &&
                        actualBreach &&
                        entry.projectedPct !== null &&
                        !projBreach && (
                          <span className="crma-compliant-badge">
                            Drops ≤65% by {entry.horizonLabel}
                          </span>
                        )}
                      {entry.projectedStatus === "not-disclosed" && (
                        <span className="sc-status sc-status-not-disclosed">
                          2030F Not disclosed
                        </span>
                      )}
                    </div>
                    <h4>{entry.segmentLabel}</h4>
                    <div className="horizon-dual-bars">
                      <div className="horizon-bar-row">
                        <span className="horizon-bar-label">
                          2025 Actual{" "}
                          <em
                            className={`sc-status sc-status-${entry.actualStatus}`}
                          >
                            {STATUS_LABELS[entry.actualStatus]}
                          </em>
                        </span>
                        <strong>{entry.actual2025Display}</strong>
                      </div>
                      {entry.actual2025Pct !== null && (
                        <div className="sc-share-track">
                          <i
                            style={{
                              width: `${Math.min(100, entry.actual2025Pct)}%`,
                              background: actualBreach
                                ? "#e86f59"
                                : techMeta?.accent ?? "#8ab9db",
                            }}
                          />
                          {state.showCrmaCeiling && (
                            <em
                              className="crma-ceiling-line"
                              style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                              title="EU CRMA 65% ceiling"
                            />
                          )}
                        </div>
                      )}

                      <div className="horizon-bar-row">
                        <span className="horizon-bar-label">
                          {entry.horizonLabel}{" "}
                          <em
                            className={`sc-status sc-status-${entry.projectedStatus}`}
                          >
                            {STATUS_LABELS[entry.projectedStatus]}
                          </em>
                        </span>
                        <strong>{entry.projectedDisplay}</strong>
                      </div>
                      {entry.projectedPct !== null && (
                        <div className="sc-share-track">
                          <i
                            style={{
                              width: `${Math.min(100, entry.projectedPct)}%`,
                              background: projBreach ? "#e5b663" : "#67c79a",
                            }}
                          />
                          {state.showCrmaCeiling && (
                            <em
                              className="crma-ceiling-line"
                              style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                              title="EU CRMA 65% ceiling"
                            />
                          )}
                        </div>
                      )}
                    </div>
                    <p className="horizon-delta-note">{entry.deltaNote}</p>
                    <div className="escape-card-foot">
                      <CompactProvenance provenance={entry.provenance} />
                      {techMeta && (
                        <button
                          type="button"
                          className="sc-fly-btn"
                          onClick={() =>
                            onJumpToStage(
                              entry.technologyId,
                              techMeta.defaultVariantId,
                              entry.stageId,
                            )
                          }
                        >
                          Inspect stage <ArrowRight size={12} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="leaderboard-list">
              {filteredLeaderboard.map((entry, idx) => {
                const isCrmaBreach =
                  entry.basis === "global-share" &&
                  entry.sharePct !== null &&
                  entry.sharePct > EU_CRMA_CEILING_PCT;
                return (
                  <article
                    key={entry.key}
                    className={`leaderboard-row${state.showCrmaCeiling && isCrmaBreach ? " crma-breach-row" : ""}`}
                  >
                    <div className="leaderboard-rank">#{idx + 1}</div>
                    <div className="leaderboard-main">
                      <div className="stress-stage-tags">
                        <span
                          className="atlas-tech-pill"
                          style={{
                            borderColor: entry.techAccent,
                            color: entry.techAccent,
                          }}
                        >
                          <i style={{ background: entry.techAccent }} />
                          {entry.techShortLabel}
                        </span>
                        <span className="sc-stage-pill">
                          S{entry.stageOrder} · {entry.stageShortName}
                        </span>
                        <span
                          className={`atlas-basis-pill basis-${entry.basis}`}
                        >
                          {entry.basis === "global-share"
                            ? "Global share"
                            : entry.basis === "trade-benchmark"
                              ? "Trade benchmark"
                              : "Qualitative / N/D"}
                        </span>
                        {state.showCrmaCeiling && isCrmaBreach && (
                          <span className="crma-breach-badge">
                            &gt;65% EU CRMA
                          </span>
                        )}
                      </div>
                      <h4>
                        {entry.topCountry && entry.sharePct !== null ? (
                          <>
                            <strong>{entry.topCountry}</strong> —{" "}
                            {entry.sharePct}%{" "}
                            <span className="lb-sub">
                              · {entry.subsegmentLabel}
                            </span>
                          </>
                        ) : (
                          <span>{entry.bottleneckDisplay}</span>
                        )}
                      </h4>
                      {entry.sharePct !== null && (
                        <div className="sc-share-track">
                          <i
                            style={{
                              width: `${Math.min(100, entry.sharePct)}%`,
                              background:
                                entry.sharePct >= 85
                                  ? "#e86f59"
                                  : entry.sharePct > EU_CRMA_CEILING_PCT
                                    ? "#e5b663"
                                    : entry.techAccent,
                            }}
                          />
                          {state.showCrmaCeiling &&
                            entry.basis === "global-share" && (
                              <em
                                className="crma-ceiling-line"
                                style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                                title="EU CRMA 65% single third-country ceiling"
                              />
                            )}
                        </div>
                      )}
                      <div className="leaderboard-meta">
                        <span className="sc-scope-inline">
                          {entry.secondCountry
                            ? `Runner-up: ${entry.secondCountry.country} (${entry.secondCountry.sharePct}%) · `
                            : ""}
                          {entry.provenance.scope}
                        </span>
                        <CompactProvenance provenance={entry.provenance} />
                      </div>
                    </div>
                    <div className="leaderboard-actions">
                      <button
                        type="button"
                        className="sc-fly-btn"
                        onClick={() =>
                          onJumpToStage(
                            entry.technologyId,
                            entry.defaultVariantId,
                            entry.stageId,
                          )
                        }
                      >
                        Inspect on 3D Earth <ArrowRight size={13} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============ WAVE E: GEOLOGY PARADOXES, FLAG-VS-OWNER & EXPORT CONTROLS ============ */}
      {activeDeck === "truth" && (
        <div className="atlas-panel uid-panel">
          <GeologyTruthDeck
            onPatch={onPatch}
            onSelectCountry={(name) => {
              onPatch({
                intelScope: "global",
                intelDeck: "country",
                intelCountry: name,
                country: name !== "European Union" ? name : null,
                autoRotate: false,
              });
              scrollToGlobeTop(state.reducedMotion);
            }}
            onJumpToTech={(tid) => {
              const meta = TECHNOLOGY_META_BY_ID[tid];
              onJumpToStage(tid, meta?.defaultVariantId ?? "nmc", "raw-extraction");
              scrollToGlobeTop(state.reducedMotion);
            }}
          />
        </div>
      )}

      {/* ============ WAVE E: DEMAND & BOM SCALE CALCULATOR ============ */}
      {activeDeck === "scale" && (
        <div className="atlas-panel uid-panel">
          <ScaleCalculatorDeck
            onSelectCountry={(name) => {
              onPatch({
                intelScope: "global",
                intelDeck: "country",
                intelCountry: name,
                country: name !== "European Union" ? name : null,
                autoRotate: false,
              });
              scrollToGlobeTop(state.reducedMotion);
            }}
          />
        </div>
      )}

      {/* ============ DECK 5: UNIFIED COUNTRY DOSSIER + POWER SILHOUETTE (15×6 MATRIX) ============ */}
      {activeDeck === "country" && (
        <div className="atlas-panel uid-panel">
          <UnifiedCountryDossierDeck
            country={state.country ?? state.intelCountry}
            onSelectCountry={(name) => {
              onPatch({
                intelScope: "global",
                intelDeck: "country",
                intelCountry: name,
                country: name !== "European Union" ? name : null,
                autoRotate: false,
              });
            }}
            onSimulateShock={(name) => {
              onPatch({
                intelScope: "global",
                intelDeck: "stress",
                intelShock: `country:${name}`,
                intelCountry: name,
                country: name !== "European Union" ? name : null,
                showShading: true,
                showPlants: true,
                showArcs: true,
                autoRotate: false,
              });
              scrollToGlobeTop(state.reducedMotion);
            }}
            onJumpToStage={(tid, vid, sid) => {
              onJumpToStage(tid, vid, sid);
              scrollToGlobeTop(state.reducedMotion);
            }}
            onFocusChampion={(cid) => {
              onPatch({
                intelScope: "global",
                intelDeck: "champions",
                showHiddenChampions: true,
                selectedChampion: cid,
                autoRotate: false,
              });
              scrollToGlobeTop(state.reducedMotion);
            }}
          />

          <div className="silhouette-picker" style={{ marginTop: "1.25rem" }}>
            <div
              className="atlas-tech-chips"
              role="group"
              aria-label="Quick-select major economies"
            >
              {MAJOR_ECONOMY_CHIPS.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={state.intelCountry === name ? "active" : ""}
                  aria-pressed={state.intelCountry === name}
                  onClick={() =>
                    onPatch({
                      intelScope: "global",
                      intelDeck: "country",
                      intelCountry: name,
                      country: name !== "European Union" ? name : null,
                      autoRotate: false,
                    })
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            <label className="stress-country-select">
              <span className="sc-kicker">
                All {countries.length} profiled economies
              </span>
              <select
                aria-label="Select country power silhouette"
                value={state.intelCountry}
                onChange={(e) => {
                  const next = e.target.value;
                  onPatch({
                    intelScope: "global",
                    intelDeck: "country",
                    intelCountry: next,
                    country: next !== "European Union" ? next : null,
                    autoRotate: false,
                  });
                }}
              >
                {countries.map((c) => (
                  <option key={c.country} value={c.country}>
                    {c.country} ({c.technologiesProfiled} techs ·{" "}
                    {c.facilityCount} plants)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="silhouette-head-banner">
            <div>
              <span className="sc-kicker">
                {totalTechs}-Technology × 6-Stage Power Silhouette
              </span>
              <h2>{silhouette.country}</h2>
            </div>
            <button
              type="button"
              className="sc-action-btn stress-jump"
              onClick={() => {
                onPatch({
                  intelScope: "global",
                  intelDeck: "stress",
                  intelShock: `country:${silhouette.country}`,
                  intelCountry: silhouette.country,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                  autoRotate: false,
                });
                scrollToGlobeTop(state.reducedMotion);
              }}
            >
              <ShieldAlert size={14} /> Stress-test {silhouette.country} on 3D
              Earth
            </button>
          </div>

          <div className="sc-kpi-strip">
            <div className="sc-kpi-card">
              <span>Active technologies</span>
              <strong>
                {silhouette.technologiesActive} / {totalTechs}
              </strong>
              <small>Profiled or hosting verified facilities</small>
            </div>
            <div className="sc-kpi-card">
              <span>Dominant stages</span>
              <strong>{silhouette.dominantStageCount}</strong>
              <small>Across {totalStages} global supply-chain stages</small>
            </div>
            <div className="sc-kpi-card">
              <span>Major stages</span>
              <strong>{silhouette.majorStageCount}</strong>
              <small>Secondary anchor / co-leading positions</small>
            </div>
            <div className="sc-kpi-card">
              <span>Mapped named plants</span>
              <strong>{silhouette.totalFacilities}</strong>
              <small>Verified SEC, DOE, USGS &amp; corporate disclosures</small>
            </div>
          </div>

          <div className="sc-depth-table-wrap">
            <table className="sc-depth-table silhouette-table">
              <thead>
                <tr>
                  <th scope="col">Technology</th>
                  <th scope="col">Furthest stage</th>
                  <th scope="col">S1 · Extraction</th>
                  <th scope="col">S2 · Refining</th>
                  <th scope="col">S3 · Midstream</th>
                  <th scope="col">S4 · Components</th>
                  <th scope="col">S5 · Systems</th>
                  <th scope="col">S6 · Recycling</th>
                </tr>
              </thead>
              <tbody>
                {silhouette.rows.map((row) => (
                  <tr key={row.technologyId}>
                    <th scope="row">
                      <button
                        type="button"
                        className="silhouette-tech-btn"
                        onClick={() =>
                          onJumpToStage(
                            row.technologyId,
                            row.defaultVariantId,
                            row.stages[0].stageId,
                          )
                        }
                      >
                        <i style={{ background: row.techAccent }} />
                        <span>
                          <strong>{row.techShortLabel}</strong>
                          <small>{row.facilities.length} plants</small>
                        </span>
                      </button>
                    </th>
                    <td>
                      <span className="sc-furthest-pill">
                        {row.profile?.furthestStageLabel ?? "Not profiled"}
                      </span>
                    </td>
                    {row.stages.map((cell) => (
                      <td key={cell.stageId}>
                        <button
                          type="button"
                          className={`sc-depth-cell sc-level-${cell.level}`}
                          title={`${silhouette.country} · ${row.techShortLabel} S${cell.stageOrder} (${cell.stageShortName}): ${cell.metricDisplay} — ${cell.role}`}
                          onClick={() =>
                            onJumpToStage(
                              row.technologyId,
                              row.defaultVariantId,
                              cell.stageId,
                            )
                          }
                        >
                          <span className="sc-cell-level">
                            {DEPTH_LEVEL_LABELS[cell.level]}
                          </span>
                          <small>{cell.metricDisplay}</small>
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
