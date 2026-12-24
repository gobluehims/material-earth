import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarClock,
  Check,
  Compass,
  Copy,
  Crown,
  Download,
  FileText,
  FlaskConical,
  Globe2,
  Layers,
  MapPin,
  Package,
  Pause,
  Play,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { sourceById } from "../data";
import {
  badgesForStage,
  chokepointsForArc,
  collisionsForTechnology,
  EU_CRMA_CEILING_PCT,
  handlingForPathway,
  handlingForTechnology,
  HIDDEN_CHAMPION_CATEGORY_LABELS,
  hiddenChampionsForTechnology,
  horizonForTechnology,
  MATURITY_LABELS,
  substitutionsForTechnology,
  type InvisibleBadgeId,
} from "../data/intel-overlays";
import {
  arcsForStage,
  countryDepthProfile,
  DEPTH_LEVEL_LABELS,
  facilitiesForStage,
  FACILITY_STATE_LABELS,
  facilityCountByStage,
  isAggregateCountry,
  pathwaysForStage,
  stageById,
  STATUS_LABELS,
  subsegmentsForStage,
  supplyChainExportCsv,
  supplyChainExportJson,
  type CountryStageDepth,
  type CountryValueChainProfile,
  type Provenance,
  type TechnologySupplyChain,
} from "../data/supply-chains";
import {
  generateTechnologyBriefingMd,
  TECHNOLOGY_META_BY_ID,
} from "../data/supply-chains/atlas";
import { AtomFlowDiagram } from "./AtomFlowDiagram";
import type { SupplyChainChemistry } from "../state";

function downloadFile(contents: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ProvenanceTag({
  provenance,
  compact = false,
}: {
  provenance: Provenance;
  compact?: boolean;
}) {
  const src = sourceById[provenance.sourceId];
  return (
    <span className={`sc-provenance${compact ? " compact" : ""}`}>
      <span className={`sc-status sc-status-${provenance.status}`}>
        {STATUS_LABELS[provenance.status]}
      </span>
      <span className="sc-date">{provenance.date}</span>
      <a
        href={provenance.url}
        target="_blank"
        rel="noreferrer"
        title={`${provenance.scope} — ${src?.publisher ?? provenance.sourceId} (${provenance.locator})`}
      >
        {provenance.locator}
        <ArrowUpRight size={12} aria-hidden="true" />
      </a>
    </span>
  );
}

export function SupplyChainExplorer({
  chain,
  stageId,
  chemistry,
  selectedCountry,
  selectedFacilityId,
  activeSubsegmentId,
  showCrmaCeiling = true,
  horizonMode = "actual-2025",
  reducedMotion = false,
  onStage,
  onChemistry,
  onSubsegment,
  onCountry,
  onFacility,
  onSource,
  onStressTestCountry,
  onSelectChokepoint,
  onToggleCrma,
  onHorizonMode,
  onOpenBoardroom,
  onSelectChampion,
  onJumpToTech,
}: {
  chain: TechnologySupplyChain;
  stageId: string;
  chemistry: SupplyChainChemistry;
  selectedCountry: string | null;
  selectedFacilityId: string | null;
  activeSubsegmentId: string | null;
  showCrmaCeiling?: boolean;
  horizonMode?: "actual-2025" | "pipeline-2030f";
  reducedMotion?: boolean;
  onStage: (stageId: string) => void;
  onChemistry: (chem: SupplyChainChemistry) => void;
  onSubsegment: (subId: string | null) => void;
  onCountry: (country: string | null) => void;
  onFacility: (facilityId: string | null) => void;
  onSource: (ids: string[]) => void;
  onStressTestCountry?: (country: string) => void;
  onSelectChokepoint?: (chokepointId: string) => void;
  onToggleCrma?: () => void;
  onHorizonMode?: (mode: "actual-2025" | "pipeline-2030f") => void;
  onOpenBoardroom?: () => void;
  onSelectChampion?: (championId: string, shock?: boolean) => void;
  onJumpToTech?: (technologyId: string, variantId: string) => void;
}) {
  const stage = stageById(chain, stageId);
  const stageIndex = chain.stages.findIndex((s) => s.id === stage.id);
  const prevStage = stageIndex > 0 ? chain.stages[stageIndex - 1] : null;
  const nextStage =
    stageIndex >= 0 && stageIndex < chain.stages.length - 1
      ? chain.stages[stageIndex + 1]
      : null;

  const subsegments = useMemo(
    () => subsegmentsForStage(stage, chemistry),
    [stage, chemistry],
  );
  const activeSub =
    subsegments.find((s) => s.id === activeSubsegmentId) ?? subsegments[0];
  const pathways = useMemo(
    () => pathwaysForStage(stage, chemistry),
    [stage, chemistry],
  );
  const techSubstitutions = useMemo(
    () => substitutionsForTechnology(chain.technologyId),
    [chain.technologyId],
  );
  const techHorizon = useMemo(
    () => horizonForTechnology(chain.technologyId),
    [chain.technologyId],
  );
  const techHandling = useMemo(
    () => handlingForTechnology(chain.technologyId),
    [chain.technologyId],
  );
  const stageBadges = useMemo(
    () => badgesForStage(chain.technologyId, stage.id),
    [chain.technologyId, stage.id],
  );
  const techCollisions = useMemo(
    () => collisionsForTechnology(chain.technologyId),
    [chain.technologyId],
  );
  const techChampions = useMemo(
    () => hiddenChampionsForTechnology(chain.technologyId),
    [chain.technologyId],
  );
  const [expandedBadge, setExpandedBadge] = useState<InvisibleBadgeId | null>(
    null,
  );
  const arcs = useMemo(
    () => arcsForStage(chain, stage.id, chemistry),
    [chain, stage.id, chemistry],
  );
  const countsByStage = useMemo(
    () => facilityCountByStage(chain, chemistry),
    [chain, chemistry],
  );
  const stage2 = chain.stages[1] ?? stage;

  const [plantScope, setPlantScope] = useState<"stage" | "all">("stage");
  const [plantStateFilter, setPlantStateFilter] = useState<string>("all");
  const [plantQuery, setPlantQuery] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [inspectedDepth, setInspectedDepth] = useState<{
    profile: CountryValueChainProfile;
    cell: CountryStageDepth;
  } | null>(null);

  useEffect(() => {
    setInspectedDepth(null);
    setExpandedBadge(null);
    setPlantQuery("");
    setPlantStateFilter("all");
    setAutoPlay(false);
  }, [chain.technologyId]);

  useEffect(() => {
    if (!autoPlay || reducedMotion) return;
    const timer = window.setInterval(() => {
      const idx = chain.stages.findIndex((s) => s.id === stage.id);
      const next = chain.stages[(idx + 1) % chain.stages.length];
      if (next) {
        onStage(next.id);
        onSubsegment(null);
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoPlay, reducedMotion, chain.stages, stage.id, onStage, onSubsegment]);

  const visibleFacilities = useMemo(() => {
    const base = facilitiesForStage(
      chain,
      plantScope === "stage" ? stage.id : "all",
      chemistry,
    );
    const q = plantQuery.trim().toLowerCase();
    return base.filter((fac) => {
      if (plantStateFilter !== "all" && fac.facilityState !== plantStateFilter)
        return false;
      if (!q) return true;
      return [
        fac.company,
        fac.name,
        fac.city,
        fac.country,
        fac.productForm,
        fac.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [chain, plantScope, stage.id, chemistry, plantStateFilter, plantQuery]);

  const selectedFacility = useMemo(
    () =>
      selectedFacilityId
        ? (chain.facilities.find((f) => f.id === selectedFacilityId) ?? null)
        : null,
    [chain.facilities, selectedFacilityId],
  );

  const selectedCountryProfile = useMemo(
    () =>
      selectedCountry ? countryDepthProfile(chain, selectedCountry) : undefined,
    [chain, selectedCountry],
  );

  const allSourceIds = useMemo(
    () => chain.sources.map((s) => s.id),
    [chain.sources],
  );

  const handleExport = (kind: "csv" | "json" | "md") => {
    if (kind === "csv") {
      downloadFile(
        supplyChainExportCsv(chain),
        `material-earth-${chain.technologyId}-supply-chain-${chain.datasetRevision}.csv`,
        "text/csv;charset=utf-8",
      );
      setExportMessage(
        "Exported CSV with full date, scope, status and primary URL provenance.",
      );
    } else if (kind === "md") {
      downloadFile(
        generateTechnologyBriefingMd(chain, stage.id, chemistry),
        `material-earth-${chain.technologyId}-briefing-${chain.datasetRevision}.md`,
        "text/markdown;charset=utf-8",
      );
      setExportMessage(
        "Downloaded executive briefing (.md) with full primary URL citations.",
      );
    } else {
      downloadFile(
        supplyChainExportJson(chain),
        `material-earth-${chain.technologyId}-supply-chain-${chain.datasetRevision}.json`,
        "application/json;charset=utf-8",
      );
      setExportMessage(
        "Exported JSON with full 6-stage schema and primary sources.",
      );
    }
  };

  const handleCopyBrief = async () => {
    const md = generateTechnologyBriefingMd(chain, stage.id, chemistry);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedBrief(true);
      setExportMessage(
        "Copied Markdown executive briefing with primary URLs to clipboard.",
      );
      setTimeout(() => setCopiedBrief(false), 2500);
    } catch {
      downloadFile(
        md,
        `material-earth-${chain.technologyId}-briefing-${chain.datasetRevision}.md`,
        "text/markdown;charset=utf-8",
      );
      setExportMessage(
        "Clipboard unavailable — downloaded executive briefing (.md) instead.",
      );
    }
  };

  return (
    <section
      className="supply-chain-explorer"
      aria-label={`${chain.title} six-stage supply chain explorer`}
      style={{ "--stage-accent": stage.accent } as CSSProperties}
    >
      <header className="sc-header">
        <div>
          <div className="sc-eyebrow">
            <Layers size={14} aria-hidden="true" />
            <span>
              6-Stage Supply-Chain Atlas · {chain.schemaVersion} ·{" "}
              {chain.datasetRevision}
            </span>
          </div>
          <h2>{chain.title}</h2>
          <p className="sc-subtitle">{chain.subtitle}</p>
        </div>
        <div className="sc-header-actions">
          <button
            type="button"
            className={`sc-action-btn${autoPlay ? " active" : ""}`}
            disabled={reducedMotion}
            aria-pressed={autoPlay}
            onClick={() => setAutoPlay((v) => !v)}
          >
            {autoPlay ? <Pause size={14} /> : <Play size={14} />}
            {autoPlay ? "Pause tour" : "Play 6 stages"}
          </button>
          {onOpenBoardroom && (
            <button
              type="button"
              className="sc-action-btn boardroom-btn"
              onClick={onOpenBoardroom}
            >
              <Printer size={14} /> Boardroom PDF
            </button>
          )}
          <button
            type="button"
            className="sc-action-btn"
            onClick={() => handleExport("md")}
          >
            <FileText size={14} /> Briefing (.md)
          </button>
          <button
            type="button"
            className="sc-action-btn"
            onClick={handleCopyBrief}
          >
            {copiedBrief ? <Check size={14} /> : <Copy size={14} />}
            {copiedBrief ? "Copied" : "Copy brief"}
          </button>
          <button
            type="button"
            className="sc-action-btn"
            onClick={() => handleExport("csv")}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="sc-action-btn"
            onClick={() => handleExport("json")}
          >
            <Download size={14} /> JSON
          </button>
          <button
            type="button"
            className="sc-action-btn"
            onClick={() => onSource(allSourceIds)}
          >
            <BookOpen size={14} /> Sources ({chain.sources.length})
          </button>
        </div>
      </header>
      {exportMessage && (
        <p className="sc-export-notice" role="status">
          {exportMessage}
        </p>
      )}

      <div className="sc-kpi-strip" aria-label="Supply chain snapshot metrics">
        <div className="sc-kpi-card">
          <span>Active stage bottleneck</span>
          <strong>{stage.bottleneckMetric.display}</strong>
          <small>
            {stage.shortName} · {stage.bottleneckMetric.provenance.date}
          </small>
        </div>
        <div className="sc-kpi-card">
          <span>Refining chokepoint</span>
          <strong>{stage2.bottleneckMetric.display}</strong>
          <small>
            {stage2.chemicalPathways?.length ?? 0} verified conversion routes
          </small>
        </div>
        <div className="sc-kpi-card">
          <span>Mapped global footprint</span>
          <strong>
            {chain.facilities.length} plants · {chain.countryDepth.length}{" "}
            economies
          </strong>
          <small>{chain.arcs.length} cross-border trade corridors</small>
        </div>
        <div className="sc-kpi-card">
          <span>
            <ShieldCheck size={12} aria-hidden="true" /> Primary provenance
          </span>
          <strong>{chain.sources.length} primary sources</strong>
          <small>Date, scope, status &amp; URL on every figure</small>
        </div>
      </div>

      {selectedCountry && (
        <div className="sc-country-ribbon" role="region" aria-live="polite">
          <div className="sc-country-ribbon-head">
            <div>
              <span className="sc-kicker">Selected economy on Earth</span>
              <strong>
                {selectedCountry}
                {selectedCountryProfile
                  ? ` — ${selectedCountryProfile.furthestStageLabel}`
                  : ""}
              </strong>
            </div>
            <div className="sc-ribbon-actions">
              {onStressTestCountry && (
                <button
                  type="button"
                  className="sc-action-btn stress-jump"
                  onClick={() => onStressTestCountry(selectedCountry)}
                >
                  <ShieldAlert size={13} /> Stress-test {selectedCountry}
                </button>
              )}
              <button
                type="button"
                className="sc-action-btn"
                onClick={() => onCountry(null)}
              >
                <X size={13} /> Clear country
              </button>
            </div>
          </div>
          {selectedCountryProfile ? (
            <>
              <p>{selectedCountryProfile.summary}</p>
              <div className="sc-ribbon-stages">
                {selectedCountryProfile.stages.map((cell) => {
                  const st = stageById(chain, cell.stageId);
                  return (
                    <button
                      key={cell.stageId}
                      type="button"
                      className={`sc-ribbon-pill sc-level-${cell.level}${st.id === stage.id ? " active" : ""}`}
                      onClick={() => {
                        setAutoPlay(false);
                        onStage(st.id);
                        onSubsegment(null);
                      }}
                    >
                      <span>S{st.order}</span>
                      <b>{DEPTH_LEVEL_LABELS[cell.level]}</b>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p>
              Highlighted on Earth. See the Country Value-Chain Depth Matrix
              below for the {chain.countryDepth.length} benchmark economies
              profiled across all 6 stages.
            </p>
          )}
        </div>
      )}

      <div className="sc-chemistry-strip">
        {chain.variants.length > 1 && (
          <div
            className="sc-chem-filter"
            role="group"
            aria-label="Filter by technology design variant"
          >
            <button
              type="button"
              className={chemistry === "all" ? "active" : ""}
              aria-pressed={chemistry === "all"}
              onClick={() => onChemistry("all")}
            >
              All designs ({chain.variants.map((v) => v.label).join(" + ")})
            </button>
            {chain.variants.map((item) => (
              <button
                key={item.id}
                type="button"
                className={chemistry === item.id ? "active" : ""}
                aria-pressed={chemistry === item.id}
                onClick={() => onChemistry(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <div className="sc-variant-cards">
          {chain.variants
            .filter((v) => chemistry === "all" || v.id === chemistry)
            .map((v) => (
              <article key={v.id} className="sc-variant-card">
                <div className="sc-variant-head">
                  <strong>{v.name}</strong>
                  <code>{v.formula}</code>
                </div>
                <p>{v.summary}</p>
                <div className="sc-variant-metrics">
                  <div>
                    <span>Market &amp; adoption</span>
                    <b>{v.marketShare.display}</b>
                    <ProvenanceTag
                      provenance={v.marketShare.provenance}
                      compact
                    />
                  </div>
                  <div>
                    <span>
                      {v.concentrationLabel ?? "Key single-country bottleneck"}
                    </span>
                    <b>{v.concentrationMetric.display}</b>
                    <ProvenanceTag
                      provenance={v.concentrationMetric.provenance}
                      compact
                    />
                  </div>
                </div>
              </article>
            ))}
        </div>
      </div>

      <nav
        className="sc-stage-stepper"
        aria-label="Six supply-chain stages synced with Earth view"
      >
        {chain.stages.map((item) => {
          const active = item.id === stage.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`sc-stage-step${active ? " active" : ""}`}
              aria-pressed={active}
              style={{ "--step-accent": item.accent } as CSSProperties}
              onClick={() => {
                setAutoPlay(false);
                onStage(item.id);
                onSubsegment(null);
              }}
            >
              <span className="sc-step-num">
                <i />
                Stage {item.order}
              </span>
              <strong>{item.shortName}</strong>
              <small>{countsByStage[item.id] ?? 0} plants</small>
            </button>
          );
        })}
      </nav>

      <AtomFlowDiagram
        chain={chain}
        activeStageId={stage.id}
        countsByStage={countsByStage}
        reducedMotion={reducedMotion}
        onStage={(nextId) => {
          setAutoPlay(false);
          onStage(nextId);
          onSubsegment(null);
        }}
      />

      <div className="sc-stage-panel">
        <div className="sc-stage-head">
          <div>
            <span className="sc-stage-badge">
              Stage {stage.order} of {chain.stages.length} · Synced with Earth
            </span>
            <h3>{stage.name}</h3>
            <p className="sc-stage-tagline">{stage.tagline}</p>
            <p className="sc-stage-summary">{stage.summary}</p>
          </div>
          <aside className="sc-bottleneck-card">
            <span className="sc-kicker">Key geographic concentration</span>
            <strong>{stage.bottleneckMetric.display}</strong>
            <p className="sc-scope-note">
              {stage.bottleneckMetric.provenance.scope}
            </p>
            <ProvenanceTag provenance={stage.bottleneckMetric.provenance} />
          </aside>
        </div>

        {stageBadges.length > 0 && (
          <div
            className="inv-badges-strip"
            role="region"
            aria-label="Invisible chokepoint vulnerability badges for this stage"
          >
            <div className="inv-badges-row">
              <span className="inv-badges-label">
                <ShieldAlert size={12} aria-hidden="true" /> Invisible
                Chokepoints:
              </span>
              {stageBadges.map((badge) => {
                const open = expandedBadge === badge.id;
                return (
                  <button
                    key={badge.id}
                    type="button"
                    className={`inv-badge-pill${open ? " active" : ""}`}
                    aria-expanded={open}
                    style={
                      {
                        "--badge-color": badge.color,
                        borderColor: badge.color,
                        color: badge.color,
                      } as CSSProperties
                    }
                    onClick={() =>
                      setExpandedBadge(open ? null : badge.id)
                    }
                  >
                    <i style={{ background: badge.color }} />
                    <span>{badge.label}</span>
                  </button>
                );
              })}
            </div>
            {expandedBadge &&
              (() => {
                const activeBadge = stageBadges.find(
                  (b) => b.id === expandedBadge,
                );
                if (!activeBadge) return null;
                return (
                  <div
                    className="inv-badge-drawer"
                    style={{ borderColor: activeBadge.color }}
                  >
                    <div className="inv-badge-drawer-top">
                      <strong style={{ color: activeBadge.color }}>
                        {activeBadge.label} — {activeBadge.headline}
                      </strong>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Close vulnerability detail"
                        onClick={() => setExpandedBadge(null)}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <p>{activeBadge.summary}</p>
                    <ProvenanceTag
                      provenance={activeBadge.provenance}
                      compact
                    />
                  </div>
                );
              })()}
          </div>
        )}

        <div className="sc-variant-focus-grid">
          {chain.variants
            .filter((v) => chemistry === "all" || v.id === chemistry)
            .map((v, idx) => {
              const focusText = stage.variantFocus[v.id];
              const metric = stage.variantMetrics?.[v.id];
              if (!focusText) return null;
              return (
                <div key={v.id} className="sc-focus-box">
                  <div className="sc-focus-top">
                    <span
                      className={`sc-chem-pill sc-chem-${v.id} sc-pill-tone-${idx % 4}`}
                    >
                      {v.label}
                    </span>
                    {metric && <strong>{metric.display}</strong>}
                  </div>
                  <p>{focusText}</p>
                  {metric && (
                    <ProvenanceTag provenance={metric.provenance} compact />
                  )}
                </div>
              );
            })}
        </div>

        {pathways.length > 0 && (
          <div className="sc-pathways-block">
            <div className="sc-block-head">
              <div>
                <span className="sc-kicker">
                  <FlaskConical size={13} aria-hidden="true" /> Exact chemical
                  &amp; metallurgical conversion pathways
                </span>
                <h4>Feedstock → engineered refining forms</h4>
              </div>
            </div>
            <div className="sc-pathways-grid">
              {pathways.map((pathway) => {
                const haz = handlingForPathway(chain.technologyId, pathway.id);
                return (
                <article key={pathway.id} className="sc-pathway-card">
                  <div className="sc-pathway-top">
                    <strong>{pathway.name}</strong>
                    <span className="sc-formula-chip">{pathway.formula}</span>
                  </div>
                  <div className="sc-pathway-flow" aria-label="Chemical route">
                    <span>{pathway.feedstock}</span>
                    {pathway.intermediate && (
                      <>
                        <ArrowRight size={13} aria-hidden="true" />
                        <span>{pathway.intermediate}</span>
                      </>
                    )}
                    <ArrowRight size={13} aria-hidden="true" />
                    <b>{pathway.refinedForm}</b>
                  </div>
                  <p>{pathway.summary}</p>
                  <div className="sc-pathway-leader">
                    <span>Top refining concentration</span>
                    <strong>{pathway.leaderMetric.display}</strong>
                    <ProvenanceTag
                      provenance={pathway.leaderMetric.provenance}
                      compact
                    />
                  </div>
                  <ul className="sc-mini-bars">
                    {pathway.countryShares.slice(0, 4).map((share) => (
                      <li key={`${pathway.id}-${share.country}`}>
                        <button
                          type="button"
                          className={
                            selectedCountry === share.country ? "active" : ""
                          }
                          onClick={() => onCountry(share.country)}
                        >
                          <span className="sc-mini-country">
                            {share.country}
                          </span>
                          <span className="sc-mini-track">
                            <i
                              style={{
                                width: `${Math.min(100, share.sharePct ?? 0)}%`,
                              }}
                            />
                          </span>
                          <span className="sc-mini-val">
                            {share.sharePct !== null
                              ? `${share.sharePct}%`
                              : "N/D"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {haz && (
                    <details className="hazmat-inline-card">
                      <summary>
                        <Package size={12} aria-hidden="true" />
                        <span>
                          Physical Form &amp; Hazmat · <b>{haz.unNumber}</b> (
                          {haz.hazardClass.split(",")[0]})
                        </span>
                      </summary>
                      <div className="hazmat-inline-body">
                        <p>
                          <strong>Form:</strong> {haz.physicalForm}
                        </p>
                        <p>
                          <strong>Handling reality:</strong>{" "}
                          {haz.handlingReality}
                        </p>
                        <p>
                          <strong>Mass ratio / logistics:</strong>{" "}
                          {haz.massRatioNote}
                        </p>
                        <p>
                          <strong>Transport rule:</strong> {haz.airTransportRule}
                        </p>
                        <ProvenanceTag provenance={haz.provenance} compact />
                      </div>
                    </details>
                  )}
                </article>
                );
              })}
            </div>
            {techHandling.length > 0 && (
              <div className="hazmat-strip-note">
                <Package size={14} aria-hidden="true" />
                <span>
                  <strong>Physical &amp; Hazmat Logistics Verified:</strong>{" "}
                  {techHandling
                    .map((h) => `${h.title} (${h.unNumber})`)
                    .join(" · ")}{" "}
                  — zero guessed freight rates or unverified transit lead times.
                </span>
              </div>
            )}
          </div>
        )}

        <div className="sc-shares-block">
          <div className="sc-block-head">
            <div>
              <span className="sc-kicker">
                <Globe2 size={13} aria-hidden="true" /> Country shares (synced
                to globe shading)
              </span>
              <h4>{activeSub?.label ?? stage.shortName}</h4>
            </div>
            <div className="sc-policy-bar-controls">
              {onToggleCrma && (
                <button
                  type="button"
                  className={`sc-policy-pill${showCrmaCeiling ? " active" : ""}`}
                  aria-pressed={showCrmaCeiling}
                  onClick={onToggleCrma}
                  title="Overlay EU Critical Raw Materials Act 65% single-country ceiling (Regulation (EU) 2024/1252)"
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                  EU CRMA 65% Cap: {showCrmaCeiling ? "ON" : "OFF"}
                </button>
              )}
              {onHorizonMode && techHorizon.length > 0 && (
                <div
                  className="sc-scope-toggle compact"
                  role="group"
                  aria-label="Actual vs 2030F pipeline horizon"
                >
                  <button
                    type="button"
                    className={horizonMode === "actual-2025" ? "active" : ""}
                    aria-pressed={horizonMode === "actual-2025"}
                    onClick={() => onHorizonMode("actual-2025")}
                  >
                    2025 Actual
                  </button>
                  <button
                    type="button"
                    className={horizonMode === "pipeline-2030f" ? "active" : ""}
                    aria-pressed={horizonMode === "pipeline-2030f"}
                    onClick={() => onHorizonMode("pipeline-2030f")}
                  >
                    <CalendarClock size={12} aria-hidden="true" /> 2030F Pipeline
                  </button>
                </div>
              )}
              {subsegments.length > 1 && (
                <div
                  className="sc-subseg-tabs"
                  role="tablist"
                  aria-label="Stage subsegments"
                >
                  {subsegments.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={activeSub?.id === sub.id}
                      className={activeSub?.id === sub.id ? "active" : ""}
                      onClick={() => onSubsegment(sub.id)}
                    >
                      {sub.label.split("(")[0].trim()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {activeSub && (
            <>
              <div className="sc-subseg-meta">
                <span>{activeSub.unitNote}</span>
                {activeSub.globalTotal && (
                  <span>
                    Global total:{" "}
                    <strong>{activeSub.globalTotal.display}</strong>{" "}
                    <ProvenanceTag
                      provenance={activeSub.globalTotal.provenance}
                      compact
                    />
                  </span>
                )}
              </div>
              <div className="sc-share-list">
                {activeSub.countryShares.map((share) => {
                  const isSelected = selectedCountry === share.country;
                  const clickable = !isAggregateCountry(share.country);
                  const breachesCrma =
                    showCrmaCeiling &&
                    !isAggregateCountry(share.country) &&
                    share.sharePct !== null &&
                    share.sharePct > EU_CRMA_CEILING_PCT;
                  return (
                    <div
                      key={`${activeSub.id}-${share.country}`}
                      className={`sc-share-row${isSelected ? " selected" : ""}${breachesCrma ? " crma-breach" : ""}`}
                    >
                      <div className="sc-share-main">
                        <button
                          type="button"
                          className="sc-share-country-btn"
                          disabled={!clickable}
                          onClick={() =>
                            clickable &&
                            onCountry(isSelected ? null : share.country)
                          }
                        >
                          <strong>
                            {share.country}
                            {breachesCrma && (
                              <em className="crma-breach-badge">
                                &gt;65% CRMA
                              </em>
                            )}
                          </strong>
                          <span className="sc-share-num">
                            {share.sharePct !== null
                              ? `${share.sharePct}%`
                              : "Not disclosed"}
                            {share.volume
                              ? ` · ${share.volume.value.toLocaleString("en-US")} ${share.volume.unit}`
                              : ""}
                          </span>
                        </button>
                        <div className="sc-share-track">
                          <i
                            style={{
                              width: `${Math.min(100, share.sharePct ?? 0)}%`,
                              background: breachesCrma ? "#e86f59" : undefined,
                            }}
                          />
                          {showCrmaCeiling && (
                            <span
                              className="crma-ceiling-line"
                              style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                              title="EU CRMA 65% single-country concentration ceiling (2030)"
                            />
                          )}
                        </div>
                      </div>
                      <div className="sc-share-meta">
                        <span className="sc-scope-inline">
                          {share.provenance.scope}
                        </span>
                        <ProvenanceTag provenance={share.provenance} compact />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {horizonMode === "pipeline-2030f" && techHorizon.length > 0 && (
            <div className="horizon-inline-panel" role="region" aria-label="2025 Actual vs 2030F Announced Pipeline">
              <div className="horizon-inline-head">
                <span className="sc-kicker">
                  <CalendarClock size={12} aria-hidden="true" /> 2025 Actual vs.
                  Announced Pipeline Horizon ({chain.title})
                </span>
                <small>
                  Reported/estimated 2025 figures strictly separated from
                  announced projections; “Not disclosed” where no primary
                  agency forecast exists.
                </small>
              </div>
              <div className="horizon-cards-grid">
                {techHorizon.map((entry) => (
                  <article key={entry.id} className="horizon-card">
                    <div className="horizon-card-top">
                      <strong>{entry.segmentLabel}</strong>
                      <span className="sc-stage-pill">
                        S{entry.stageOrder} · {entry.horizonLabel}
                      </span>
                    </div>
                    <div className="horizon-bars">
                      <div className="horizon-bar-row">
                        <span>2025 Actual ({STATUS_LABELS[entry.actualStatus]})</span>
                        <b>{entry.actual2025Display}</b>
                        {entry.actual2025Pct !== null && (
                          <div className="sc-share-track">
                            <i style={{ width: `${Math.min(100, entry.actual2025Pct)}%` }} />
                            {showCrmaCeiling && (
                              <span
                                className="crma-ceiling-line"
                                style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                      <div className="horizon-bar-row">
                        <span>
                          {entry.horizonLabel} Pipeline (
                          {STATUS_LABELS[entry.projectedStatus]})
                        </span>
                        <b
                          className={
                            entry.projectedStatus === "not-disclosed"
                              ? "nd-val"
                              : ""
                          }
                        >
                          {entry.projectedDisplay}
                        </b>
                        {entry.projectedPct !== null && (
                          <div className="sc-share-track">
                            <i
                              style={{
                                width: `${Math.min(100, entry.projectedPct)}%`,
                                background:
                                  entry.projectedPct > EU_CRMA_CEILING_PCT
                                    ? "#e86f59"
                                    : "#72d6a3",
                              }}
                            />
                            {showCrmaCeiling && (
                              <span
                                className="crma-ceiling-line"
                                style={{ left: `${EU_CRMA_CEILING_PCT}%` }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="horizon-delta-note">{entry.deltaNote}</p>
                    <ProvenanceTag provenance={entry.provenance} compact />
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

        {arcs.length > 0 && (
          <div className="sc-arcs-block">
            <span className="sc-kicker">
              <Compass size={13} aria-hidden="true" /> Cross-border flows shown
              on globe ({arcs.length})
            </span>
            <div className="sc-arcs-list">
              {arcs.map((arc) => {
                const straits = chokepointsForArc(arc.id);
                return (
                <article key={arc.id} className="sc-arc-card">
                  <div className="sc-arc-route">
                    <strong>{arc.fromLabel}</strong>
                    <ArrowRight size={13} aria-hidden="true" />
                    <strong>{arc.toLabel}</strong>
                    <span className={`sc-arc-kind sc-arc-${arc.kind}`}>
                      {arc.kind === "documented"
                        ? "Documented corridor"
                        : "Trade corridor"}
                    </span>
                  </div>
                  <p className="sc-arc-form">{arc.materialForm}</p>
                  {straits.length > 0 && (
                    <div className="arc-straits-row">
                      <span>Maritime corridors:</span>
                      {straits.map((cp) => (
                        <button
                          key={cp.id}
                          type="button"
                          className="arc-strait-pill"
                          onClick={() => onSelectChokepoint?.(cp.id)}
                          title={`Plot & fly to ${cp.name} on 3D Earth`}
                        >
                          <Anchor size={11} aria-hidden="true" />
                          {cp.shortName}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="sc-scope-note">{arc.provenance.scope}</p>
                  <ProvenanceTag provenance={arc.provenance} compact />
                </article>
                );
              })}
            </div>
          </div>
        )}

        <div className="sc-stage-nav-footer">
          {prevStage ? (
            <button
              type="button"
              className="sc-stage-nav-btn"
              onClick={() => {
                setAutoPlay(false);
                onStage(prevStage.id);
                onSubsegment(null);
              }}
            >
              <ArrowLeft size={14} /> Stage {prevStage.order} ·{" "}
              {prevStage.shortName}
            </button>
          ) : (
            <span />
          )}
          {nextStage && (
            <button
              type="button"
              className="sc-stage-nav-btn primary"
              onClick={() => {
                setAutoPlay(false);
                onStage(nextStage.id);
                onSubsegment(null);
              }}
            >
              Next: Stage {nextStage.order} · {nextStage.shortName}{" "}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="sc-depth-section">
        <div className="sc-block-head">
          <div>
            <span className="sc-kicker">Country Value-Chain Depth Matrix</span>
            <h3>How far up the processing chain each country goes</h3>
            <p className="sc-section-lead">
              Mining nations rarely capture downstream value. Select any cell to
              inspect its exact dated metric, role, and primary source while
              syncing the 3D Earth to that country and stage.
            </p>
          </div>
          <div className="sc-depth-legend" aria-label="Stage depth legend">
            {(
              [
                "dominant",
                "major",
                "active",
                "emerging",
                "minimal",
                "absent",
              ] as const
            ).map((level) => (
              <span key={level}>
                <i className={`sc-depth-dot sc-level-${level}`} />
                {DEPTH_LEVEL_LABELS[level]}
              </span>
            ))}
          </div>
        </div>

        <div className="sc-depth-table-wrap">
          <table className="sc-depth-table">
            <thead>
              <tr>
                <th scope="col">Country / Bloc</th>
                <th scope="col">Furthest stage</th>
                {chain.stages.map((st) => (
                  <th
                    key={st.id}
                    scope="col"
                    className={st.id === stage.id ? "active-col" : ""}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        onStage(st.id);
                        onSubsegment(null);
                      }}
                    >
                      S{st.order} · {st.shortName}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chain.countryDepth.map((profile) => {
                const rowSelected = selectedCountry === profile.country;
                return (
                  <tr
                    key={profile.country}
                    className={rowSelected ? "selected-row" : ""}
                  >
                    <th scope="row">
                      <button
                        type="button"
                        className="sc-depth-country-btn"
                        onClick={() => {
                          onCountry(rowSelected ? null : profile.country);
                          const matchCell =
                            profile.stages.find((c) => c.stageId === stage.id) ??
                            profile.stages[0];
                          if (matchCell)
                            setInspectedDepth({ profile, cell: matchCell });
                        }}
                      >
                        <strong>{profile.country}</strong>
                      </button>
                    </th>
                    <td>
                      <span className="sc-furthest-pill">
                        {profile.furthestStageLabel}
                      </span>
                    </td>
                    {chain.stages.map((st) => {
                      const cell = profile.stages.find(
                        (item) => item.stageId === st.id,
                      );
                      if (!cell) return <td key={st.id}>—</td>;
                      const isInspected =
                        inspectedDepth?.profile.country === profile.country &&
                        inspectedDepth?.cell.stageId === st.id;
                      return (
                        <td
                          key={st.id}
                          className={st.id === stage.id ? "active-col" : ""}
                        >
                          <button
                            type="button"
                            className={`sc-depth-cell sc-level-${cell.level}${isInspected ? " inspected" : ""}`}
                            title={`${profile.country} · ${st.shortName}: ${cell.metric.display} (${cell.role})`}
                            onClick={() => {
                              setAutoPlay(false);
                              setInspectedDepth({ profile, cell });
                              onStage(st.id);
                              onSubsegment(null);
                              if (profile.country !== "European Union") {
                                onCountry(profile.country);
                              }
                            }}
                          >
                            <span className="sc-cell-level">
                              {DEPTH_LEVEL_LABELS[cell.level]}
                            </span>
                            <small>{cell.metric.display}</small>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {inspectedDepth && (
          <div className="sc-depth-inspector" role="region" aria-live="polite">
            <div className="sc-depth-inspector-top">
              <div>
                <span className="sc-kicker">
                  {inspectedDepth.profile.country} ·{" "}
                  {stageById(chain, inspectedDepth.cell.stageId).name}
                </span>
                <h4>{inspectedDepth.cell.metric.display}</h4>
              </div>
              <span
                className={`sc-furthest-pill sc-level-${inspectedDepth.cell.level}`}
              >
                {DEPTH_LEVEL_LABELS[inspectedDepth.cell.level]} · Furthest:{" "}
                {inspectedDepth.profile.furthestStageLabel}
              </span>
            </div>
            <p className="sc-depth-role">
              <strong>Stage role:</strong> {inspectedDepth.cell.role}
            </p>
            <p className="sc-depth-summary">{inspectedDepth.profile.summary}</p>
            <p className="sc-scope-note">
              <strong>Scope:</strong>{" "}
              {inspectedDepth.cell.metric.provenance.scope}
            </p>
            <ProvenanceTag provenance={inspectedDepth.cell.metric.provenance} />
          </div>
        )}
      </div>

      <div className="sc-plants-section">
        <div className="sc-block-head">
          <div>
            <span className="sc-kicker">
              <Building2 size={13} aria-hidden="true" /> Named Companies &amp;
              Facilities
            </span>
            <h3>
              Verified plants ({visibleFacilities.length} shown ·{" "}
              {chain.facilities.length} total)
            </h3>
            <p className="sc-section-lead">
              Every facility is backed by an SEC 10-K/20-F filing, government
              agency record, or primary corporate disclosure. Select any plant
              to fly the 3D Earth to its coordinates.
            </p>
          </div>
          <div className="sc-plant-controls">
            <div
              className="sc-scope-toggle"
              role="group"
              aria-label="Plant list scope"
            >
              <button
                type="button"
                className={plantScope === "stage" ? "active" : ""}
                aria-pressed={plantScope === "stage"}
                onClick={() => setPlantScope("stage")}
              >
                Stage {stage.order} ({countsByStage[stage.id] ?? 0})
              </button>
              <button
                type="button"
                className={plantScope === "all" ? "active" : ""}
                aria-pressed={plantScope === "all"}
                onClick={() => setPlantScope("all")}
              >
                All 6 stages ({chain.facilities.length})
              </button>
            </div>
            <select
              aria-label="Filter facility operational state"
              value={plantStateFilter}
              onChange={(e) => setPlantStateFilter(e.target.value)}
            >
              <option value="all">All operational states</option>
              {Object.entries(FACILITY_STATE_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <label className="sc-plant-search">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                placeholder="Filter company, plant, country…"
                value={plantQuery}
                onChange={(e) => setPlantQuery(e.target.value)}
              />
            </label>
          </div>
        </div>

        {selectedFacility && (
          <div className="sc-selected-plant-banner" role="status">
            <div>
              <span className="sc-kicker">Focused on Earth</span>
              <strong>
                {selectedFacility.company} — {selectedFacility.name} (
                {selectedFacility.city}, {selectedFacility.country})
              </strong>
              <span>
                {selectedFacility.productForm} ·{" "}
                {selectedFacility.capacity.display}
              </span>
            </div>
            <button type="button" onClick={() => onFacility(null)}>
              Clear focus
            </button>
          </div>
        )}

        <div className="sc-plants-grid">
          {visibleFacilities.map((fac) => {
            const isSelected = fac.id === selectedFacilityId;
            const facStage = stageById(chain, fac.stageId);
            return (
              <article
                key={fac.id}
                className={`sc-plant-card${isSelected ? " selected" : ""}`}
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
                  <span className="sc-stage-pill">
                    S{facStage.order} · {facStage.shortName}
                  </span>
                  {fac.chemistries.map((c, idx) => {
                    const vLabel =
                      chain.variants.find((v) => v.id === c)?.label ??
                      c.toUpperCase();
                    return (
                      <span
                        key={c}
                        className={`sc-chem-pill sc-chem-${c} sc-pill-tone-${idx % 4}`}
                      >
                        {vLabel}
                      </span>
                    );
                  })}
                </div>
                <dl className="sc-plant-facts">
                  <div>
                    <dt>Product form</dt>
                    <dd>{fac.productForm}</dd>
                  </div>
                  <div>
                    <dt>Disclosed capacity / figure</dt>
                    <dd>
                      <strong>{fac.capacity.display}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Scope</dt>
                    <dd>{fac.capacity.provenance.scope}</dd>
                  </div>
                </dl>
                <p className="sc-plant-notes">{fac.notes}</p>
                <div className="sc-plant-footer">
                  <ProvenanceTag
                    provenance={fac.capacity.provenance}
                    compact
                  />
                  <button
                    type="button"
                    className="sc-fly-btn"
                    onClick={() => {
                      setAutoPlay(false);
                      if (fac.stageId !== stage.id) onStage(fac.stageId);
                      onFacility(isSelected ? null : fac.id);
                      if (!isSelected) {
                        const explorer = document.querySelector(
                          ".explorer.chain-explorer",
                        );
                        explorer?.scrollTo({
                          top: 0,
                          behavior: reducedMotion ? "instant" : "smooth",
                        });
                      }
                    }}
                  >
                    <Globe2 size={13} aria-hidden="true" />
                    {isSelected ? "Focused" : "Locate on globe"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {visibleFacilities.length === 0 && (
          <p className="empty">
            No named facilities match the active stage, design, and search
            filters. Try switching to “All 6 stages” or clearing filters.
          </p>
        )}
      </div>

      {techCollisions.length > 0 && (
        <section
          className="sc-collisions-section"
          aria-label="Cross-technology resource collisions"
        >
          <div className="sc-block-head">
            <div>
              <span className="sc-kicker">
                <Zap size={13} aria-hidden="true" /> Cross-Technology Resource
                Collisions ({techCollisions.length})
              </span>
              <h3>
                Where {chain.title} competes directly for the same finite
                physical capacity
              </h3>
            </div>
          </div>
          <div className="collisions-grid">
            {techCollisions.map((col) => {
              const otherTechId =
                col.sourceTechId === chain.technologyId
                  ? col.targetTechId
                  : col.sourceTechId;
              const otherMeta = TECHNOLOGY_META_BY_ID[otherTechId];
              return (
                <article key={col.id} className="collision-card">
                  <div className="collision-card-head">
                    <span className="collision-resource">
                      {col.sharedResource}
                    </span>
                    {otherMeta && (
                      <span
                        className="atlas-tech-pill"
                        style={{
                          borderColor: otherMeta.accent,
                          color: otherMeta.accent,
                        }}
                      >
                        <i style={{ background: otherMeta.accent }} />
                        Collides with {otherMeta.shortLabel}
                      </span>
                    )}
                  </div>
                  <p>{col.summary}</p>
                  <div className="escape-card-foot">
                    <ProvenanceTag provenance={col.provenance} compact />
                    {otherMeta && onJumpToTech && (
                      <button
                        type="button"
                        className="sc-fly-btn"
                        onClick={() =>
                          onJumpToTech(otherMeta.id, otherMeta.defaultVariantId)
                        }
                      >
                        Open {otherMeta.shortLabel} <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {techChampions.length > 0 && (
        <section
          className="sc-champions-strip-section"
          aria-label="Hidden Champions tied to this technology"
        >
          <div className="sc-block-head">
            <div>
              <span className="sc-kicker champion-kicker">
                <Crown size={13} aria-hidden="true" /> Hidden Champions &amp;
                Single-Company Bottlenecks ({techChampions.length})
              </span>
              <h3>
                Accidental monopolists &amp; physical singularities behind{" "}
                {chain.title}
              </h3>
            </div>
          </div>
          <div className="sc-champ-mini-grid">
            {techChampions.slice(0, 6).map((hc) => (
              <article key={hc.id} className="sc-champ-mini-card">
                <div className="sc-champ-mini-top">
                  <strong>{hc.company}</strong>
                  <span>
                    {HIDDEN_CHAMPION_CATEGORY_LABELS[hc.category]} ·{" "}
                    {hc.country}
                  </span>
                </div>
                <p className="sc-champ-flip-inline">
                  <em>{hc.publicIdentity}</em> → <b>{hc.secretChokepoint}</b>
                </p>
                <div className="sc-champ-mini-foot">
                  <small>{hc.shareDisplay}</small>
                  {onSelectChampion && (
                    <div className="sc-champ-mini-btns">
                      <button
                        type="button"
                        className="sc-fly-btn"
                        onClick={() => onSelectChampion(hc.id, false)}
                      >
                        Locate
                      </button>
                      <button
                        type="button"
                        className="sc-fly-btn shock-btn"
                        onClick={() => onSelectChampion(hc.id, true)}
                      >
                        Shock
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {techSubstitutions.length > 0 && (
        <section
          className="sc-escape-section"
          aria-label="Engineering substitution and redesign escape hatches"
        >
          <div className="sc-block-head">
            <div>
              <span className="sc-kicker">
                <Wrench size={13} aria-hidden="true" /> CTO &amp; Systems
                Engineer · Redesign Escape Hatches
              </span>
              <h3>
                Verified engineering alternatives when a chokepoint locks (
                {techSubstitutions.length})
              </h3>
              <p className="sc-section-lead">
                Concrete material and architecture substitutions documented by
                DOE, IEA, Argonne, NIST, USGS, and peer-reviewed literature—with
                honest performance and secondary supply-chain trade-offs.
              </p>
            </div>
          </div>
          <div className="escape-grid">
            {techSubstitutions.map((sub) => (
              <article key={sub.id} className="escape-card">
                <div className="escape-card-head">
                  <span className={`escape-maturity mat-${sub.maturity}`}>
                    {MATURITY_LABELS[sub.maturity]}
                  </span>
                  <span className="escape-bypass">
                    Bypasses: {sub.chokepointBypassed}
                  </span>
                </div>
                <h4>
                  <span>{sub.baseline}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                  <strong>{sub.alternative}</strong>
                </h4>
                <div className="escape-metric-pill">
                  {sub.keyMetricDisplay}
                </div>
                <dl className="escape-tradeoffs">
                  <div>
                    <dt>Material &amp; supply trade-off</dt>
                    <dd>{sub.materialTradeOff}</dd>
                  </div>
                  <div>
                    <dt>Engineering &amp; performance trade-off</dt>
                    <dd>{sub.performanceTradeOff}</dd>
                  </div>
                </dl>
                <div className="escape-card-foot">
                  <ProvenanceTag provenance={sub.provenance} compact />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <details className="sc-methodology">
        <summary>
          Methodology, status definitions &amp; dataset provenance (
          {chain.datasetRevision})
        </summary>
        <ul>
          {chain.methodologyNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <button
          type="button"
          className="text-button"
          onClick={() => onSource(allSourceIds)}
        >
          Inspect all {chain.sources.length} primary source records{" "}
          <ArrowUpRight size={14} />
        </button>
      </details>
    </section>
  );
}
