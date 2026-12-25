import { useState } from "react";
import {
  Anchor,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Crown,
  FileText,
  GitBranch,
  Globe2,
  GraduationCap,
  MapPin,
  Printer,
  Scale,
  ShieldAlert,
  Table2,
  X,
  Zap,
} from "lucide-react";
import {
  allSupplyChainSources,
  FACILITY_STATE_LABELS,
  STATUS_LABELS,
  supplyChains,
} from "../data/supply-chains";
import {
  allAtlasFacilities,
  compareTwoEconomies,
  countryPowerSilhouette,
  facilityByAtlasKey,
  facilityStateCounts,
  generateCountryBriefingMd,
  generateEconomyDuelBriefingMd,
  generateStressTestBriefingMd,
  resolveStressTestInput,
  TECHNOLOGY_META,
  TECHNOLOGY_META_BY_ID,
} from "../data/supply-chains/atlas";
import { guidedIntelBriefings } from "../data/supply-chains/briefings";
import {
  allIntelOverlaySources,
  HIDDEN_CHAMPION_CATEGORY_LABELS,
  hiddenChampionById,
  INVISIBLE_BADGES,
  MARITIME_CHOKEPOINTS,
} from "../data/intel-overlays";
import {
  runCompoundDualShock,
  runSingleCompanyShock,
  traceByproductCascade,
} from "../data/intel-overlays/domino";
import { buildCountryDossier } from "../data/countryDossier";
import type { State } from "../state";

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

export function GlobalIntelInspector({
  mode,
  state,
  onPatch,
  onJumpToStage,
  onSource,
  onOpenBriefings,
  onOpenBoardroom,
}: {
  mode: "pinned" | "full";
  state: State;
  onPatch: (patch: Partial<State>) => void;
  onJumpToStage: (
    technologyId: string,
    variantId: string,
    stageId: string,
    facilityId?: string | null,
  ) => void;
  onSource: (ids: string[]) => void;
  onOpenBriefings: () => void;
  onOpenBoardroom?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const totalTechs = supplyChains.length;
  const totalBriefings = guidedIntelBriefings().length;
  const activeStress = resolveStressTestInput(state.intelShock);
  const activeDualShock =
    state.intelShock && state.dualShockB
      ? runCompoundDualShock(state.intelShock, state.dualShockB)
      : null;
  const pinnedChampion = hiddenChampionById(
    state.selectedChampion ?? state.championShockId,
  );
  const activeChampShock = state.championShockId
    ? runSingleCompanyShock(state.championShockId)
    : null;
  const activeByproduct = state.byproductHostId
    ? traceByproductCascade(state.byproductHostId, state.byproductDropPct)
    : null;
  const isDuel = state.intelDeck === "duel";
  const activeDuel = isDuel
    ? compareTwoEconomies(state.duelCountryA, state.duelCountryB)
    : null;
  const selectedFacility = facilityByAtlasKey(state.supplyFacility);
  const selectedStrait = state.selectedChokepoint
    ? MARITIME_CHOKEPOINTS.find((c) => c.id === state.selectedChokepoint)
    : undefined;
  const focusCountry = state.country ?? state.intelCountry;
  const silhouette = countryPowerSilhouette(focusCountry);
  const countryDossier = buildCountryDossier(focusCountry);
  const allFacs = allAtlasFacilities();
  const counts = facilityStateCounts(allFacs);
  const allSourceIds = Array.from(
    new Set([
      ...allSupplyChainSources.map((s) => s.id),
      ...allIntelOverlaySources.map((s) => s.id),
    ]),
  );

  const buildBrief = () => {
    if (activeDuel) {
      return {
        md: generateEconomyDuelBriefingMd(activeDuel),
        filename: `material-earth-duel-${activeDuel.countryA.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-vs-${activeDuel.countryB.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`,
      };
    }
    if (activeStress) {
      return {
        md: generateStressTestBriefingMd(activeStress),
        filename: `material-earth-stress-${(activeStress.preset?.id ?? activeStress.country).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`,
      };
    }
    return {
      md: generateCountryBriefingMd(silhouette),
      filename: `material-earth-country-${silhouette.country.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`,
    };
  };

  const handleCopy = async () => {
    const { md, filename } = buildBrief();
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      downloadMd(md, filename);
    }
  };

  const pinnedFacilityCard = selectedFacility && (
    <section
      className="intel-dossier-card facility-dossier"
      aria-label="Selected facility dossier"
    >
      <div className="section-line">
        <span className="sc-kicker">
          <MapPin size={12} aria-hidden="true" /> Pinned Plant on 3D Earth
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear selected plant"
          onClick={() => onPatch({ supplyFacility: null })}
        >
          <X size={14} />
        </button>
      </div>
      <div className="dossier-tags">
        <span
          className="atlas-tech-pill"
          style={{
            borderColor: selectedFacility.techAccent,
            color: selectedFacility.techAccent,
          }}
        >
          <i style={{ background: selectedFacility.techAccent }} />
          {selectedFacility.techShortLabel}
        </span>
        <span
          className={`sc-op-state sc-op-${selectedFacility.facilityState}`}
        >
          {FACILITY_STATE_LABELS[selectedFacility.facilityState]}
        </span>
      </div>
      <h3>{selectedFacility.company}</h3>
      <p className="dossier-sub">
        {selectedFacility.name} · {selectedFacility.city},{" "}
        {selectedFacility.country}
      </p>
      <div className="dossier-metric-row">
        <span>S{selectedFacility.stageOrder} · {selectedFacility.stageShortName}</span>
        <strong>{selectedFacility.capacity.display}</strong>
      </div>
      <p className="dossier-notes">{selectedFacility.notes}</p>
      <div className="dossier-foot">
        <a
          href={selectedFacility.capacity.provenance.url}
          target="_blank"
          rel="noreferrer"
          className="atlas-source-link"
        >
          {STATUS_LABELS[selectedFacility.capacity.provenance.status]} ·{" "}
          {selectedFacility.capacity.provenance.date} ·{" "}
          {selectedFacility.capacity.provenance.locator}
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
        {mode === "full" && (
          <button
            type="button"
            className="text-button"
            onClick={() =>
              onJumpToStage(
                selectedFacility.technologyId,
                selectedFacility.defaultVariantId,
                selectedFacility.stageId,
                selectedFacility.id,
              )
            }
          >
            Open 6-stage view <ArrowRight size={12} />
          </button>
        )}
      </div>
    </section>
  );

  const pinnedChampionCard = pinnedChampion && (
    <section
      className={`intel-dossier-card champion-dossier${state.championShockId === pinnedChampion.id ? " is-shocked" : ""}`}
      aria-label="Pinned Hidden Champion dossier"
    >
      <div className="section-line">
        <span className="sc-kicker champion-kicker">
          <Crown size={12} aria-hidden="true" /> Hidden Champion ·{" "}
          {HIDDEN_CHAMPION_CATEGORY_LABELS[pinnedChampion.category]}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear pinned Hidden Champion"
          onClick={() =>
            onPatch({ selectedChampion: null, championShockId: null })
          }
        >
          <X size={14} />
        </button>
      </div>
      <h3>{pinnedChampion.company}</h3>
      <p className="dossier-sub">
        {pinnedChampion.hqCity}, {pinnedChampion.country} ·{" "}
        {pinnedChampion.shareDisplay}
      </p>
      <div className="champion-flip-box">
        <div className="champ-flip-side public">
          <span>Public Identity</span>
          <strong>{pinnedChampion.publicIdentity}</strong>
        </div>
        <div className="champ-flip-arrow" aria-hidden="true">
          →
        </div>
        <div className="champ-flip-side secret">
          <span>Secret Chokepoint</span>
          <strong>{pinnedChampion.secretChokepoint}</strong>
        </div>
      </div>
      <p className="dossier-notes">{pinnedChampion.whyIrreplaceable}</p>
      {pinnedChampion.vulnerabilityBadges.length > 0 && (
        <div className="dossier-tags">
          {pinnedChampion.vulnerabilityBadges.map((bId) => {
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
      )}
      {activeChampShock &&
        activeChampShock.champion.id === pinnedChampion.id && (
          <div className="champ-shock-live-box">
            <strong>
              SINGLE-COMPANY SHOCK ACTIVE ·{" "}
              {activeChampShock.affectedTechLabels.join(", ")}
            </strong>
            <p>{pinnedChampion.shockSummary}</p>
          </div>
        )}
      <div className="dossier-actions">
        <button
          type="button"
          className={`sc-action-btn${state.championShockId === pinnedChampion.id ? " stress-jump active" : " stress-jump"}`}
          onClick={() =>
            onPatch({
              geoLayer: "chain",
              intelScope: "global",
              showHiddenChampions: true,
              selectedChampion: pinnedChampion.id,
              championShockId:
                state.championShockId === pinnedChampion.id
                  ? null
                  : pinnedChampion.id,
              intelShock: null,
              dualShockB: null,
              showShading: true,
              showPlants: true,
              showArcs: true,
              autoRotate: false,
            })
          }
        >
          <ShieldAlert size={13} />
          {state.championShockId === pinnedChampion.id
            ? "Stop Shock"
            : "Single-Company Shock"}
        </button>
        <button
          type="button"
          className="sc-action-btn"
          onClick={() =>
            onPatch({
              intelScope: "global",
              intelDeck: "champions",
              showHiddenChampions: true,
              autoRotate: false,
            })
          }
        >
          <Crown size={13} /> All 32
        </button>
      </div>
      <div className="dossier-foot">
        <a
          href={pinnedChampion.provenance.url}
          target="_blank"
          rel="noreferrer"
          className="atlas-source-link"
        >
          {STATUS_LABELS[pinnedChampion.provenance.status]} ·{" "}
          {pinnedChampion.provenance.date} ·{" "}
          {pinnedChampion.provenance.locator}
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
      </div>
    </section>
  );

  const pinnedByproductCard = activeByproduct && (
    <section
      className="intel-dossier-card byproduct-dossier"
      aria-label="Active Byproduct Cascade scenario"
    >
      <div className="section-line">
        <span className="sc-kicker sim-kicker">
          <GitBranch size={12} aria-hidden="true" /> Byproduct Cascade ·
          SCENARIO SIM
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear byproduct cascade"
          onClick={() => onPatch({ byproductHostId: null })}
        >
          <X size={14} />
        </button>
      </div>
      <h3>
        {activeByproduct.model.hostIndustry} (−{activeByproduct.hostDropPct}%)
      </h3>
      <p className="dossier-notes">{activeByproduct.model.hostShareSummary}</p>
      <ul className="dossier-hold-list">
        {activeByproduct.model.ripples.map((r) => (
          <li key={r.companionMaterial}>
            <span>{r.companionMaterial}</span>
            <strong>{r.affectedTechIds.map((t) => TECHNOLOGY_META_BY_ID[t]?.shortLabel ?? t).join(", ")}</strong>
          </li>
        ))}
      </ul>
      <div className="dossier-foot">
        <a
          href={activeByproduct.model.provenance.url}
          target="_blank"
          rel="noreferrer"
          className="atlas-source-link"
        >
          {activeByproduct.model.provenance.locator} (
          {activeByproduct.model.provenance.date})
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
      </div>
    </section>
  );

  const pinnedShockCard = activeDualShock ? (
    <section
      className="intel-dossier-card shock-dossier dual-shock-dossier"
      aria-label="Active compound dual-shock dossier"
    >
      <div className="section-line">
        <span className="stress-badge">
          <Zap size={12} aria-hidden="true" /> Compound Dual-Shock
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear dual-shock"
          onClick={() => onPatch({ intelShock: null, dualShockB: null })}
        >
          <X size={14} />
        </button>
      </div>
      <h3>
        {activeDualShock.resultA.country} + {activeDualShock.resultB.country}
      </h3>
      <div className="dossier-mini-kpis">
        <div>
          <span>Techs hit</span>
          <strong>
            {activeDualShock.combinedAffectedTechIds.length} / {totalTechs}
          </strong>
        </div>
        <div>
          <span>Overlaps</span>
          <strong>{activeDualShock.overlappingStages.length}</strong>
        </div>
        <div>
          <span>Vanished alt</span>
          <strong className="stalled-num">
            {activeDualShock.vanishedBackups.length}
          </strong>
        </div>
        <div>
          <span>Surviving op</span>
          <strong>{activeDualShock.survivingOperating.length}</strong>
        </div>
      </div>
      <p className="dossier-notes">
        {activeDualShock.vanishedBackups.length > 0
          ? `${activeDualShock.vanishedBackups.length} ex-country backup plant(s) that survived one shock alone disappear under simultaneous ${activeDualShock.resultA.country} + ${activeDualShock.resultB.country} disruption.`
          : `${activeDualShock.combinedAffectedStages.length} combined stages exposed across ${activeDualShock.combinedAffectedTechIds.length} technologies.`}
      </p>
    </section>
  ) : activeStress && (
    <section
      className="intel-dossier-card shock-dossier"
      aria-label="Active chokepoint stress-test dossier"
    >
      <div className="section-line">
        <span className="stress-badge">
          <ShieldAlert size={12} aria-hidden="true" /> Active Stress-Test
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear active stress-test"
          onClick={() => onPatch({ intelShock: null, dualShockB: null })}
        >
          <X size={14} />
        </button>
      </div>
      <h3>
        {activeStress.preset
          ? activeStress.preset.shortLabel
          : `${activeStress.country} Shock`}
      </h3>
      <div className="dossier-mini-kpis">
        <div>
          <span>Techs hit</span>
          <strong>
            {activeStress.affectedTechIds.length} / {totalTechs}
          </strong>
        </div>
        <div>
          <span>Peak share</span>
          <strong>
            {activeStress.peakStage?.sharePct !== null && activeStress.peakStage
              ? `${activeStress.peakStage.sharePct}%`
              : "Qual."}
          </strong>
        </div>
        <div>
          <span>Ex-country alt</span>
          <strong>{activeStress.exCountryAlternatives.operating.length} op</strong>
        </div>
        <div>
          <span>Stalled alt</span>
          <strong>{activeStress.exCountryAlternatives.stalled.length}</strong>
        </div>
      </div>
      <p className="dossier-notes">
        {activeStress.preset
          ? activeStress.preset.contextNote
          : `${activeStress.affectedStages.length} affected supply-chain stages across ${activeStress.affectedTechIds.length} technologies.`}
      </p>
      <div className="dossier-actions">
        <button
          type="button"
          className="sc-action-btn"
          onClick={() => {
            const { md, filename } = buildBrief();
            downloadMd(md, filename);
          }}
        >
          <FileText size={13} /> Briefing (.md)
        </button>
        <button type="button" className="sc-action-btn" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </section>
  );

  const pinnedStraitCard = selectedStrait && (
    <section
      className="intel-dossier-card maritime-dossier"
      aria-label="Selected maritime chokepoint dossier"
    >
      <div className="section-line">
        <span className="sc-kicker maritime-kicker">
          <Anchor size={12} aria-hidden="true" /> Maritime Chokepoint
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Clear selected maritime chokepoint"
          onClick={() => onPatch({ selectedChokepoint: null })}
        >
          <X size={14} />
        </button>
      </div>
      <h3>{selectedStrait.name}</h3>
      <p className="dossier-sub">{selectedStrait.region}</p>
      <div className="dossier-metric-row">
        <span>{selectedStrait.linkedArcIds.length} linked trade arcs</span>
        <strong>{selectedStrait.metricDisplay}</strong>
      </div>
      <p className="dossier-notes">{selectedStrait.corridorRole}</p>
      <ul className="dossier-hold-list">
        {selectedStrait.keyCommodities.slice(0, 4).map((item) => (
          <li key={item}>
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div className="dossier-foot">
        <a
          href={selectedStrait.provenance.url}
          target="_blank"
          rel="noreferrer"
          className="atlas-source-link"
        >
          {STATUS_LABELS[selectedStrait.provenance.status]} ·{" "}
          {selectedStrait.provenance.date} · {selectedStrait.provenance.locator}
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
      </div>
    </section>
  );

  const shortEcon = (name: string) =>
    ({
      "United States": "U.S.",
      "European Union": "EU-27",
      "Japan & South Korea": "JP+KR",
      "United Kingdom": "U.K.",
      "South Korea": "S. Korea",
      "South Africa": "S. Africa",
      "Democratic Republic of the Congo": "DRC",
    })[name] ?? name;

  const pinnedDuelCard = activeDuel && (
    <section
      className="intel-dossier-card duel-dossier"
      aria-label="Active economy duel dossier"
    >
      <div className="section-line">
        <span className="sc-kicker duel-kicker">
          <Scale size={12} aria-hidden="true" /> Live Economy Duel
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Exit economy duel"
          onClick={() => onPatch({ intelDeck: "plants" })}
        >
          <X size={14} />
        </button>
      </div>
      <h3>
        <span className="duel-a-txt">{activeDuel.countryA}</span> vs.{" "}
        <span className="duel-b-txt">{activeDuel.countryB}</span>
      </h3>
      <div className="dossier-mini-kpis">
        <div>
          <span>{shortEcon(activeDuel.countryA)} dom.</span>
          <strong className="duel-a-txt">
            {activeDuel.silhouetteA.dominantStageCount}
          </strong>
        </div>
        <div>
          <span>{shortEcon(activeDuel.countryB)} dom.</span>
          <strong className="duel-b-txt">
            {activeDuel.silhouetteB.dominantStageCount}
          </strong>
        </div>
        <div>
          <span>Stage edge</span>
          <strong>
            {activeDuel.totalStagesALeads}–{activeDuel.totalStagesBLeads}
          </strong>
        </div>
        <div>
          <span>Sharp gaps</span>
          <strong>{activeDuel.sharpGapStages.length}</strong>
        </div>
      </div>
      <div className="dossier-actions">
        {onOpenBoardroom && (
          <button
            type="button"
            className="sc-action-btn"
            onClick={onOpenBoardroom}
          >
            <Printer size={13} /> Boardroom PDF
          </button>
        )}
        <button type="button" className="sc-action-btn" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy .md"}
        </button>
      </div>
    </section>
  );

  if (mode === "pinned") {
    if (
      !pinnedFacilityCard &&
      !pinnedShockCard &&
      !pinnedStraitCard &&
      !pinnedChampionCard &&
      !pinnedByproductCard
    )
      return null;
    return (
      <div className="inspector-pinned-intel">
        {pinnedChampionCard}
        {pinnedStraitCard}
        {pinnedShockCard}
        {pinnedByproductCard}
        {pinnedFacilityCard}
      </div>
    );
  }

  return (
    <aside
      className="inspector global-intel-inspector"
      aria-label="Global intelligence dossier"
    >
      <div className="inspector-inner">
        <div className="section-line">
          <div>
            <span className="sc-kicker">
              <Globe2 size={12} aria-hidden="true" /> Live Global Dossier
            </span>
            <h2>All {totalTechs} Technologies</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Inspect all primary sources"
            onClick={() => onSource(allSourceIds)}
          >
            <BookOpen size={17} />
          </button>
        </div>

        <div className="dossier-mini-kpis global-totals">
          <div>
            <span>Plants</span>
            <strong>{counts.total}</strong>
          </div>
          <div>
            <span>Operating</span>
            <strong>{counts.operating}</strong>
          </div>
          <div>
            <span>Pipeline</span>
            <strong>{counts.pipeline}</strong>
          </div>
          <div>
            <span>Stalled</span>
            <strong className="stalled-num">{counts.stalled}</strong>
          </div>
        </div>

        {pinnedChampionCard}
        {pinnedStraitCard}
        {pinnedDuelCard}
        {pinnedShockCard}
        {pinnedByproductCard}
        {pinnedFacilityCard}

        <section
          className="intel-dossier-card country-dossier"
          aria-label={`${silhouette.country} cross-technology profile`}
        >
          <div className="section-line">
            <span className="sc-kicker">
              <Table2 size={12} aria-hidden="true" /> Economy Focus
            </span>
            {state.country && (
              <button
                type="button"
                className="icon-button"
                aria-label="Clear selected country"
                onClick={() => onPatch({ country: null })}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <h3>{silhouette.country}</h3>
          {countryDossier.specialNuanceNote && (
            <p className="dossier-nuance-note">{countryDossier.specialNuanceNote}</p>
          )}
          <div className="dossier-mini-kpis">
            <div>
              <span>Active techs</span>
              <strong>
                {silhouette.technologiesActive} / {totalTechs}
              </strong>
            </div>
            <div>
              <span>CRMA &gt;65%</span>
              <strong className={countryDossier.crmaBreachCount > 0 ? "stalled-num" : ""}>
                {countryDossier.crmaBreachCount}
              </strong>
            </div>
            <div>
              <span>USGS Rows</span>
              <strong>{countryDossier.mineralHoldings.length}</strong>
            </div>
            <div>
              <span>Champions</span>
              <strong>{countryDossier.hiddenChampions.length}</strong>
            </div>
          </div>
          {silhouette.strongestHolds.length > 0 && (
            <ul className="dossier-hold-list">
              {silhouette.strongestHolds.slice(0, 4).map((hold) => (
                <li key={`${hold.technologyId}:${hold.stageId}`}>
                  <span>
                    {hold.techShortLabel} · S{hold.stageOrder}
                  </span>
                  <strong>{hold.display}</strong>
                </li>
              ))}
            </ul>
          )}
          <div className="dossier-actions">
            <button
              type="button"
              className="sc-action-btn stress-jump"
              onClick={() =>
                onPatch({
                  intelScope: "global",
                  intelDeck: "stress",
                  intelShock: `country:${silhouette.country}`,
                  intelCountry: silhouette.country,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                })
              }
            >
              <ShieldAlert size={13} /> Stress-test
            </button>
            <button
              type="button"
              className="sc-action-btn"
              onClick={() =>
                onPatch({
                  intelScope: "global",
                  intelDeck: "country",
                  intelCountry: silhouette.country,
                })
              }
            >
              <Table2 size={13} /> {totalTechs}×6 Matrix
            </button>
          </div>
        </section>

        <section className="intel-dossier-card" aria-label="Technology color key">
          <span className="sc-kicker">Filter 3D Earth by Technology</span>
          <div className="dossier-tech-key">
            <button
              type="button"
              className={state.intelTechFilter === "all" ? "active" : ""}
              onClick={() => onPatch({ intelTechFilter: "all" })}
            >
              All {totalTechs}
            </button>
            {TECHNOLOGY_META.map((tech) => (
              <button
                key={tech.id}
                type="button"
                className={state.intelTechFilter === tech.id ? "active" : ""}
                onClick={() =>
                  onPatch({
                    intelTechFilter:
                      state.intelTechFilter === tech.id ? "all" : tech.id,
                  })
                }
              >
                <i style={{ background: tech.accent }} />
                {tech.shortLabel}
              </button>
            ))}
          </div>
        </section>

        <div className="dossier-actions">
          {onOpenBoardroom && (
            <button
              type="button"
              className="sc-action-btn"
              onClick={onOpenBoardroom}
            >
              <Printer size={13} /> Boardroom PDF
            </button>
          )}
          <button
            type="button"
            className="sc-action-btn"
            onClick={() => {
              const { md, filename } = buildBrief();
              downloadMd(md, filename);
            }}
          >
            <FileText size={13} /> Export .md
          </button>
          <button
            type="button"
            className="sc-action-btn"
            onClick={onOpenBriefings}
          >
            <GraduationCap size={13} /> {totalBriefings} Briefings
          </button>
        </div>
      </div>
    </aside>
  );
}
