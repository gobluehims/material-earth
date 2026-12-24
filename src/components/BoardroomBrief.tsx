import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Download,
  Printer,
  Scale,
  ShieldAlert,
  Layers,
  X,
} from "lucide-react";
import { sourceById } from "../data";
import {
  DEPTH_LEVEL_LABELS,
  FACILITY_STATE_LABELS,
  STATUS_LABELS,
  supplyChains,
  type Provenance,
  type TechnologySupplyChain,
} from "../data/supply-chains";
import {
  allAtlasFacilities,
  generateEconomyDuelBriefingMd,
  generateStressTestBriefingMd,
  isPipelineFacility,
  isStalledFacility,
  TECHNOLOGY_META_BY_ID,
  type EconomyDuelResult,
  type StressTestResult,
} from "../data/supply-chains/atlas";
import {
  badgesForTechnology,
  ENGINEERING_SUBSTITUTIONS,
  EU_CRMA_CEILING_PCT,
  handlingForTechnology,
  hiddenChampionsForTechnology,
  horizonForTechnology,
  INTEL_OVERLAY_REVISION,
  MATURITY_LABELS,
  POLICY_BENCHMARKS,
  substitutionsForTechnology,
} from "../data/intel-overlays";

export type BoardroomMode = "tech" | "stress" | "duel";

interface BibItem {
  index: number;
  publisher: string;
  title: string;
  date: string;
  locator: string;
  status: string;
  url: string;
}

function createBibCollector() {
  const byUrl = new Map<string, BibItem>();
  const list: BibItem[] = [];

  const cite = (prov: Provenance): number => {
    const existing = byUrl.get(prov.url);
    if (existing) return existing.index;
    const src = sourceById[prov.sourceId];
    const item: BibItem = {
      index: list.length + 1,
      publisher: src?.publisher ?? prov.sourceId,
      title: src?.title ?? prov.locator,
      date: prov.date,
      locator: prov.locator,
      status: STATUS_LABELS[prov.status],
      url: prov.url,
    };
    byUrl.set(prov.url, item);
    list.push(item);
    return item.index;
  };

  return { cite, list };
}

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

export function BoardroomBrief({
  initialMode,
  activeChain,
  stressResult,
  duelResult,
  onClose,
}: {
  initialMode: BoardroomMode;
  activeChain: TechnologySupplyChain | undefined;
  stressResult: StressTestResult;
  duelResult: EconomyDuelResult;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<BoardroomMode>(
    initialMode === "tech" && !activeChain ? "stress" : initialMode,
  );
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    document.body.classList.add("boardroom-print-active");
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("boardroom-print-active");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const totalTechs = supplyChains.length;
  const totalStages = totalTechs * 6;
  const totalFacilities = useMemo(() => allAtlasFacilities().length, []);
  const techBadges = useMemo(
    () => (activeChain ? badgesForTechnology(activeChain.technologyId) : []),
    [activeChain],
  );
  const techChampions = useMemo(
    () =>
      activeChain ? hiddenChampionsForTechnology(activeChain.technologyId) : [],
    [activeChain],
  );
  const techHandling = useMemo(
    () => (activeChain ? handlingForTechnology(activeChain.technologyId) : []),
    [activeChain],
  );
  const techSubstitutions = useMemo(
    () =>
      activeChain ? substitutionsForTechnology(activeChain.technologyId) : [],
    [activeChain],
  );
  const techHorizon = useMemo(
    () => (activeChain ? horizonForTechnology(activeChain.technologyId) : []),
    [activeChain],
  );
  const stressSubstitutions = useMemo(
    () =>
      ENGINEERING_SUBSTITUTIONS.filter((s) =>
        stressResult.affectedTechIds.includes(s.technologyId),
      ),
    [stressResult.affectedTechIds],
  );

  // Build deterministic numbered bibliography for whichever mode is active
  const bibModel = useMemo(() => {
    const collector = createBibCollector();
    const refs = new Map<string, number>();
    const add = (key: string, prov: Provenance) => {
      refs.set(key, collector.cite(prov));
    };

    if (mode === "tech" && activeChain) {
      for (const st of activeChain.stages) {
        add(`stage:${st.id}`, st.bottleneckMetric.provenance);
        for (const sub of st.subsegments) {
          if (sub.globalTotal) add(`subtot:${st.id}:${sub.id}`, sub.globalTotal.provenance);
          for (const cs of sub.countryShares.slice(0, 2)) {
            add(`cs:${st.id}:${sub.id}:${cs.country}`, cs.provenance);
          }
        }
      }
      for (const h of techHorizon) {
        add(`hor:${h.id}`, h.provenance);
      }
      for (const fac of activeChain.facilities) {
        add(`fac:${fac.id}`, fac.capacity.provenance);
      }
      for (const hz of techHandling) {
        add(`hz:${hz.id}`, hz.provenance);
      }
      for (const sub of techSubstitutions) {
        add(`esc:${sub.id}`, sub.provenance);
      }
    } else if (mode === "stress") {
      for (const st of stressResult.affectedStages) {
        add(`st:${st.key}`, st.provenance);
      }
      for (const fac of [
        ...stressResult.inCountryFacilities,
        ...stressResult.exCountryAlternatives.operating,
        ...stressResult.exCountryAlternatives.pipeline,
        ...stressResult.exCountryAlternatives.stalled,
      ]) {
        add(`fac:${fac.atlasKey}`, fac.capacity.provenance);
      }
      for (const sub of stressSubstitutions) {
        add(`esc:${sub.id}`, sub.provenance);
      }
    } else {
      for (const bm of POLICY_BENCHMARKS) {
        add(`bm:${bm.id}`, bm.provenance);
      }
      for (const fac of [
        ...duelResult.facilitiesA,
        ...duelResult.facilitiesB,
      ]) {
        add(`fac:${fac.atlasKey}`, fac.capacity.provenance);
      }
    }

    return { refs, list: collector.list };
  }, [
    mode,
    activeChain,
    techHorizon,
    techHandling,
    techSubstitutions,
    stressResult,
    stressSubstitutions,
    duelResult,
  ]);

  const handleDownloadMd = () => {
    if (mode === "tech" && activeChain) {
      const lines = [
        `# Material Earth Boardroom Dossier — ${activeChain.title}`,
        "",
        `- **Dataset Revision:** \`${activeChain.datasetRevision}\` · **Overlays:** \`${INTEL_OVERLAY_REVISION}\``,
        `- **Facilities Mapped:** ${techFacCounts.total} (${techFacCounts.operating} operating · ${techFacCounts.pipeline} pipeline · ${techFacCounts.stalled} stalled)`,
        "",
        "## 1. Six-Stage Concentration & EU CRMA 65% Summary",
        "",
        "| Stage | Primary Bottleneck | Status / Date | Source URL |",
        "| --- | --- | --- | --- |",
        ...activeChain.stages.map(
          (st) =>
            `| S${st.order} · ${st.name} | ${st.bottleneckMetric.display} | ${STATUS_LABELS[st.bottleneckMetric.provenance.status]} (${st.bottleneckMetric.provenance.date}) | ${st.bottleneckMetric.provenance.url} |`,
        ),
        "",
        "## 2. Mapped Named Facilities",
        "",
        ...activeChain.facilities.map(
          (f) =>
            `- **${f.company} — ${f.name}** (${f.city}, ${f.country}; ${FACILITY_STATE_LABELS[f.facilityState]}): ${f.capacity.display} · ${f.productForm} — ${f.capacity.provenance.url}`,
        ),
      ];
      if (techSubstitutions.length > 0) {
        lines.push("", "## 3. CTO Engineering Escape Hatches", "");
        for (const s of techSubstitutions) {
          lines.push(
            `- **${s.baseline} → ${s.alternative}** (${MATURITY_LABELS[s.maturity]}; bypasses ${s.chokepointBypassed}): ${s.keyMetricDisplay}. ${s.performanceTradeOff} — ${s.provenance.url}`,
          );
        }
      }
      lines.push("", "## 4. Numbered Primary Bibliography", "");
      for (const item of bibModel.list) {
        lines.push(
          `${item.index}. **${item.publisher}** — ${item.title} (${item.date}; ${item.locator}): ${item.url}`,
        );
      }
      downloadMd(
        lines.join("\n"),
        `material-earth-${activeChain.technologyId}-boardroom-brief.md`,
      );
      return;
    }
    if (mode === "duel") {
      const slug = `${duelResult.countryA}-vs-${duelResult.countryB}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      downloadMd(
        generateEconomyDuelBriefingMd(duelResult),
        `material-earth-duel-${slug}-boardroom-brief.md`,
      );
      return;
    }
    const slug = (stressResult.preset?.id ?? stressResult.country)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    downloadMd(
      generateStressTestBriefingMd(stressResult),
      `material-earth-stress-${slug}-boardroom-brief.md`,
    );
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const techFacCounts = useMemo(() => {
    if (!activeChain) return { total: 0, operating: 0, pipeline: 0, stalled: 0 };
    const operating = activeChain.facilities.filter(
      (f) => f.facilityState === "operating",
    ).length;
    const pipeline = activeChain.facilities.filter((f) =>
      isPipelineFacility(f.facilityState),
    ).length;
    const stalled = activeChain.facilities.filter((f) =>
      isStalledFacility(f.facilityState),
    ).length;
    return {
      total: activeChain.facilities.length,
      operating,
      pipeline,
      stalled,
    };
  }, [activeChain]);

  return (
    <div
      className="boardroom-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Boardroom Executive Dossier — Print or Save as PDF"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="boardroom-shell">
        <div className="boardroom-toolbar no-print">
          <div className="boardroom-toolbar-left">
            <span className="boardroom-toolbar-title">
              <Printer size={15} aria-hidden="true" /> Boardroom Executive
              Dossier
            </span>
            <div
              className="boardroom-mode-tabs"
              role="tablist"
              aria-label="Choose Boardroom dossier scope"
            >
              {activeChain && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "tech"}
                  className={mode === "tech" ? "active" : ""}
                  onClick={() => setMode("tech")}
                >
                  <Layers size={13} aria-hidden="true" /> Technology
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={mode === "stress"}
                className={mode === "stress" ? "active" : ""}
                onClick={() => setMode("stress")}
              >
                <ShieldAlert size={13} aria-hidden="true" /> Stress-Test
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "duel"}
                className={mode === "duel" ? "active" : ""}
                onClick={() => setMode("duel")}
              >
                <Scale size={13} aria-hidden="true" /> Economy Duel
              </button>
            </div>
          </div>
          <div className="boardroom-toolbar-actions">
            <button
              type="button"
              className="boardroom-print-btn"
              onClick={() => window.print()}
            >
              <Printer size={14} aria-hidden="true" /> Print / Save as PDF
            </button>
            <button
              type="button"
              className="boardroom-secondary-btn"
              onClick={handleDownloadMd}
            >
              <Download size={14} aria-hidden="true" /> Markdown (.md)
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className="boardroom-close-btn"
              aria-label="Close Boardroom Dossier"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <article className="boardroom-print-sheet">
          <header className="br-masthead">
            <div className="br-masthead-top">
              <span className="br-brand">
                MATERIAL EARTH · EXECUTIVE BRIEFING
              </span>
              <span className="br-meta-stamp">
                Dataset: {activeChain?.datasetRevision ?? "supply-chain-2026-12-23.1"} ·
                Overlays: {INTEL_OVERLAY_REVISION} · Exported {todayStr}
              </span>
            </div>

            {mode === "tech" && activeChain && (
              <>
                <h1>{activeChain.title}</h1>
                <p className="br-subtitle">{activeChain.subtitle}</p>
              </>
            )}
            {mode === "stress" && (
              <>
                <h1>
                  {stressResult.preset
                    ? stressResult.preset.label
                    : `${stressResult.country} Supply-Chain Disruption Stress-Test`}
                </h1>
                <p className="br-subtitle">
                  {stressResult.preset
                    ? stressResult.preset.contextNote
                    : `Cross-technology exposure sweep across all ${totalTechs} technologies, ${totalStages} stages, and ${totalFacilities} verified facilities for ${stressResult.country}.`}
                </p>
              </>
            )}
            {mode === "duel" && (
              <>
                <h1>
                  Head-to-Head Economy Duel: {duelResult.countryA} vs.{" "}
                  {duelResult.countryB}
                </h1>
                <p className="br-subtitle">
                  Primary-sourced comparison across all {totalTechs} civilization
                  technologies, {totalStages} supply-chain stages, and{" "}
                  {totalFacilities} mapped facilities. Zero synthetic scores.
                </p>
              </>
            )}
          </header>

          {/* ============ SECTION 1: EXECUTIVE KPI SUMMARY ============ */}
          <section className="br-section">
            <h2>1. Executive Summary</h2>
            {mode === "tech" && activeChain && (
              <div className="br-kpi-grid">
                <div className="br-kpi">
                  <span>Supply-chain stages</span>
                  <strong>{activeChain.stages.length}</strong>
                  <small>Extraction through end-of-life recycling</small>
                </div>
                <div className="br-kpi">
                  <span>Mapped facilities</span>
                  <strong>{techFacCounts.total}</strong>
                  <small>
                    {techFacCounts.operating} operating ·{" "}
                    {techFacCounts.pipeline} pipeline · {techFacCounts.stalled}{" "}
                    stalled
                  </small>
                </div>
                <div className="br-kpi">
                  <span>Tightest bottleneck</span>
                  <strong>
                    {activeChain.stages[1]?.bottleneckMetric.display ??
                      activeChain.stages[0].bottleneckMetric.display}
                  </strong>
                  <small>
                    Stage 2 ({activeChain.stages[1]?.shortName}) · Ref [
                    {bibModel.refs.get(
                      `stage:${activeChain.stages[1]?.id ?? activeChain.stages[0].id}`,
                    )}
                    ]
                  </small>
                </div>
                <div className="br-kpi">
                  <span>Verified sources cited</span>
                  <strong>{bibModel.list.length}</strong>
                  <small>Full numbered URLs in Section 5</small>
                </div>
              </div>
            )}

            {mode === "stress" && (
              <div className="br-kpi-grid">
                <div className="br-kpi">
                  <span>Exposed technologies</span>
                  <strong>
                    {stressResult.affectedTechIds.length} / {totalTechs}
                  </strong>
                  <small>
                    {stressResult.affectedStages.length} affected stages
                  </small>
                </div>
                <div className="br-kpi">
                  <span>Peak single-stage share</span>
                  <strong>
                    {stressResult.peakStage
                      ? stressResult.peakStage.shareDisplay
                      : "Qualitative"}
                  </strong>
                  <small>
                    {stressResult.peakStage
                      ? `${stressResult.peakStage.techShortLabel} · S${stressResult.peakStage.stageOrder}`
                      : "Facility exposure"}
                  </small>
                </div>
                <div className="br-kpi">
                  <span>In-{stressResult.country} plants</span>
                  <strong>{stressResult.inCountryFacilities.length}</strong>
                  <small>
                    {stressResult.affectedArcs.length} cross-border trade arcs
                  </small>
                </div>
                <div className="br-kpi">
                  <span>Ex-{stressResult.country} alternatives</span>
                  <strong>
                    {stressResult.exCountryAlternatives.operating.length}{" "}
                    operating
                  </strong>
                  <small>
                    +{stressResult.exCountryAlternatives.pipeline.length}{" "}
                    pipeline ·{" "}
                    {stressResult.exCountryAlternatives.stalled.length} stalled
                  </small>
                </div>
              </div>
            )}

            {mode === "duel" && (
              <div className="br-kpi-grid">
                <div className="br-kpi">
                  <span>{duelResult.countryA}</span>
                  <strong>
                    {duelResult.silhouetteA.dominantStageCount} dominant ·{" "}
                    {duelResult.silhouetteA.majorStageCount} major
                  </strong>
                  <small>
                    {duelResult.countsA.total} plants (
                    {duelResult.countsA.operating} op ·{" "}
                    {duelResult.countsA.pipeline} pipe ·{" "}
                    {duelResult.countsA.stalled} stalled)
                  </small>
                </div>
                <div className="br-kpi">
                  <span>{duelResult.countryB}</span>
                  <strong>
                    {duelResult.silhouetteB.dominantStageCount} dominant ·{" "}
                    {duelResult.silhouetteB.majorStageCount} major
                  </strong>
                  <small>
                    {duelResult.countsB.total} plants (
                    {duelResult.countsB.operating} op ·{" "}
                    {duelResult.countsB.pipeline} pipe ·{" "}
                    {duelResult.countsB.stalled} stalled)
                  </small>
                </div>
                <div className="br-kpi">
                  <span>{totalStages}-Stage Head-to-Head</span>
                  <strong>
                    {duelResult.totalStagesALeads} –{" "}
                    {duelResult.totalStagesBLeads}
                  </strong>
                  <small>{duelResult.totalTiedStages} stages tied</small>
                </div>
                <div className="br-kpi">
                  <span>Widest depth gaps</span>
                  <strong>{duelResult.sharpGapStages.length} stages</strong>
                  <small>≥2 depth tiers apart across {totalTechs} chains</small>
                </div>
              </div>
            )}
          </section>

          {/* ============ SECTION 2: CONCENTRATION TABLE ============ */}
          <section className="br-section">
            <h2>
              {mode === "duel"
                ? `2. ${totalTechs}-Technology Value-Chain Depth Comparison`
                : "2. Concentration & EU CRMA 65% Policy Ceiling Table"}
            </h2>

            {mode === "tech" && activeChain && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Stage</th>
                    <th>Primary Bottleneck Metric</th>
                    <th>Top Country Share (vs. 65% CRMA)</th>
                    <th>2030F Pipeline</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {activeChain.stages.map((st) => {
                    const topShare = st.subsegments
                      .flatMap((s) => s.countryShares)
                      .filter((c) => c.sharePct !== null)
                      .sort((a, b) => (b.sharePct ?? 0) - (a.sharePct ?? 0))[0];
                    const hor = techHorizon.find((h) => h.stageId === st.id);
                    const breach =
                      topShare?.sharePct !== null &&
                      topShare?.sharePct !== undefined &&
                      topShare.sharePct > EU_CRMA_CEILING_PCT;
                    return (
                      <tr key={st.id}>
                        <td>
                          <strong>S{st.order}</strong> · {st.name}
                        </td>
                        <td>{st.bottleneckMetric.display}</td>
                        <td>
                          {topShare
                            ? `${topShare.country}: ${topShare.sharePct}%${breach ? " (>65% BREACH)" : ""}`
                            : "Qualitative / trade benchmark"}
                        </td>
                        <td>
                          {hor
                            ? `${hor.projectedDisplay} (${hor.horizonLabel})`
                            : "Not disclosed"}
                        </td>
                        <td className="br-ref-col">
                          [{bibModel.refs.get(`stage:${st.id}`)}]
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {mode === "stress" && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Technology</th>
                    <th>Stage</th>
                    <th>Verified Exposure</th>
                    <th>Subsegment / Role</th>
                    <th>Ex-{stressResult.country} Plants</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {stressResult.affectedStages.map((st) => (
                    <tr key={st.key}>
                      <td>
                        <strong>{st.techShortLabel}</strong>
                      </td>
                      <td>
                        S{st.stageOrder} · {st.stageShortName}
                      </td>
                      <td>
                        {st.shareDisplay}
                        {st.basis === "global-share" &&
                        st.sharePct !== null &&
                        st.sharePct > EU_CRMA_CEILING_PCT
                          ? " (>65% CRMA)"
                          : ""}
                      </td>
                      <td>{st.subsegmentLabel}</td>
                      <td>
                        {st.exCountryOperatingCount} op ·{" "}
                        {st.exCountryPipelineCount} pipe
                      </td>
                      <td className="br-ref-col">
                        [{bibModel.refs.get(`st:${st.key}`)}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {mode === "duel" && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Technology</th>
                    <th>{duelResult.countryA} Furthest</th>
                    <th>{duelResult.countryB} Furthest</th>
                    <th>Plants (A / B)</th>
                    <th>Stage Edge (A–B)</th>
                  </tr>
                </thead>
                <tbody>
                  {duelResult.rows.map((row) => (
                    <tr key={row.technologyId}>
                      <td>
                        <strong>{row.techLabel}</strong>
                      </td>
                      <td>{row.furthestA}</td>
                      <td>{row.furthestB}</td>
                      <td>
                        {row.facilitiesA} / {row.facilitiesB}
                      </td>
                      <td>
                        {row.aLeadsCount} – {row.bLeadsCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* ============ SECTION 3: OPERATIONAL VS STALLED FACILITIES ============ */}
          <section className="br-section">
            <h2>
              {mode === "duel"
                ? `3. Mapped Facilities — ${duelResult.countryA} (${duelResult.countsA.total}) vs. ${duelResult.countryB} (${duelResult.countsB.total})`
                : "3. Operational vs. Pipeline vs. Stalled Named Facilities"}
            </h2>

            {mode === "tech" && activeChain && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Company &amp; Facility</th>
                    <th>Location</th>
                    <th>Stage</th>
                    <th>Status</th>
                    <th>Verified Capacity &amp; Form</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {activeChain.facilities.map((fac) => (
                    <tr key={fac.id}>
                      <td>
                        <strong>{fac.company}</strong> — {fac.name}
                      </td>
                      <td>
                        {fac.city}, {fac.country}
                      </td>
                      <td>{fac.stageId}</td>
                      <td>
                        <span
                          className={`br-state-tag st-${fac.facilityState}`}
                        >
                          {FACILITY_STATE_LABELS[fac.facilityState]}
                        </span>
                      </td>
                      <td>
                        <strong>{fac.capacity.display}</strong> ·{" "}
                        {fac.productForm}
                      </td>
                      <td className="br-ref-col">
                        [{bibModel.refs.get(`fac:${fac.id}`)}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {mode === "stress" && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Company &amp; Facility</th>
                    <th>Location</th>
                    <th>Tech / Stage</th>
                    <th>Status</th>
                    <th>Verified Capacity</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...stressResult.exCountryAlternatives.operating
                      .slice(0, 14)
                      .map((f) => ({ role: "Operating Alt", f })),
                    ...stressResult.exCountryAlternatives.pipeline
                      .slice(0, 8)
                      .map((f) => ({ role: "Pipeline Alt", f })),
                    ...stressResult.exCountryAlternatives.stalled.map((f) => ({
                      role: "Stalled / Paused",
                      f,
                    })),
                  ].map(({ role, f }) => (
                    <tr key={`${role}-${f.atlasKey}`}>
                      <td>
                        <strong>{role}</strong>
                      </td>
                      <td>
                        {f.company} — {f.name}
                      </td>
                      <td>
                        {f.city}, {f.country}
                      </td>
                      <td>
                        {f.techShortLabel} S{f.stageOrder}
                      </td>
                      <td>{FACILITY_STATE_LABELS[f.facilityState]}</td>
                      <td>{f.capacity.display}</td>
                      <td className="br-ref-col">
                        [{bibModel.refs.get(`fac:${f.atlasKey}`)}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {mode === "duel" && (
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Side</th>
                    <th>Company &amp; Facility</th>
                    <th>Location</th>
                    <th>Tech / Stage</th>
                    <th>Status</th>
                    <th>Verified Capacity</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...duelResult.facilitiesA
                      .slice(0, 12)
                      .map((f) => ({ side: duelResult.countryA, f })),
                    ...duelResult.facilitiesB
                      .slice(0, 12)
                      .map((f) => ({ side: duelResult.countryB, f })),
                  ].map(({ side, f }) => (
                    <tr key={`${side}-${f.atlasKey}`}>
                      <td>
                        <strong>{side}</strong>
                      </td>
                      <td>
                        {f.company} — {f.name}
                      </td>
                      <td>
                        {f.city}, {f.country}
                      </td>
                      <td>
                        {f.techShortLabel} S{f.stageOrder}
                      </td>
                      <td>{FACILITY_STATE_LABELS[f.facilityState]}</td>
                      <td>{f.capacity.display}</td>
                      <td className="br-ref-col">
                        [{bibModel.refs.get(`fac:${f.atlasKey}`)}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* ============ SECTION 4: HAZMAT + ESCAPE HATCHES + HIDDEN CHAMPIONS ============ */}
          {mode === "tech" &&
            activeChain &&
            (techHandling.length > 0 ||
              techSubstitutions.length > 0 ||
              techChampions.length > 0 ||
              techBadges.length > 0) && (
              <section className="br-section">
                <h2>
                  4. Invisible Vulnerabilities, Hidden Champions, Hazmat &amp;
                  Escape Hatches
                </h2>
                {techBadges.length > 0 && (
                  <p className="br-subtitle" style={{ marginBottom: 10 }}>
                    <strong>Invisible Chokepoint Badges:</strong>{" "}
                    {techBadges
                      .map((b) => `${b.label} (${b.headline})`)
                      .join(" · ")}
                  </p>
                )}
                {techChampions.length > 0 && (
                  <p className="br-subtitle" style={{ marginBottom: 12 }}>
                    <strong>Hidden Champions:</strong>{" "}
                    {techChampions
                      .slice(0, 6)
                      .map(
                        (c) =>
                          `${c.company} (${c.publicIdentity} → ${c.secretChokepoint})`,
                      )
                      .join("; ")}
                  </p>
                )}
                {techHandling.length > 0 && (
                  <table className="br-table br-table-spaced">
                    <thead>
                      <tr>
                        <th>Chemical / Pathway</th>
                        <th>UN &amp; Hazard Class</th>
                        <th>Air Transport</th>
                        <th>Physical Form &amp; Handling Reality</th>
                        <th>Ref</th>
                      </tr>
                    </thead>
                    <tbody>
                      {techHandling.map((h) => (
                        <tr key={h.id}>
                          <td>
                            <strong>{h.title}</strong>
                          </td>
                          <td>
                            {h.unNumber} · {h.hazardClass}
                          </td>
                          <td>{h.airTransportRule}</td>
                          <td>
                            {h.physicalForm}. {h.handlingReality}
                          </td>
                          <td className="br-ref-col">
                            [{bibModel.refs.get(`hz:${h.id}`)}]
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {techSubstitutions.length > 0 && (
                  <table className="br-table">
                    <thead>
                      <tr>
                        <th>Redesign Pathway</th>
                        <th>Maturity</th>
                        <th>Key Verified Trade-Off</th>
                        <th>Ref</th>
                      </tr>
                    </thead>
                    <tbody>
                      {techSubstitutions.map((s) => (
                        <tr key={s.id}>
                          <td>
                            <strong>{s.baseline}</strong> → {s.alternative}
                            <div className="br-subline">
                              Bypasses: {s.chokepointBypassed}
                            </div>
                          </td>
                          <td>{MATURITY_LABELS[s.maturity]}</td>
                          <td>
                            <strong>{s.keyMetricDisplay}.</strong>{" "}
                            {s.materialTradeOff} {s.performanceTradeOff}
                          </td>
                          <td className="br-ref-col">
                            [{bibModel.refs.get(`esc:${s.id}`)}]
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            )}

          {mode === "stress" && stressSubstitutions.length > 0 && (
            <section className="br-section">
              <h2>4. CTO &amp; Systems Engineer · Redesign Escape Hatches</h2>
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Tech</th>
                    <th>Baseline → Alternative</th>
                    <th>Maturity</th>
                    <th>Verified Trade-Off</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {stressSubstitutions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>
                          {TECHNOLOGY_META_BY_ID[s.technologyId]?.shortLabel ??
                            s.technologyId}
                        </strong>
                      </td>
                      <td>
                        {s.baseline} → <strong>{s.alternative}</strong>
                      </td>
                      <td>{MATURITY_LABELS[s.maturity]}</td>
                      <td>
                        <strong>{s.keyMetricDisplay}.</strong>{" "}
                        {s.performanceTradeOff}
                      </td>
                      <td className="br-ref-col">
                        [{bibModel.refs.get(`esc:${s.id}`)}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {mode === "duel" && duelResult.sharpGapStages.length > 0 && (
            <section className="br-section">
              <h2>4. Widest Value-Chain Asymmetries (≥2 Depth Tiers Apart)</h2>
              <table className="br-table">
                <thead>
                  <tr>
                    <th>Technology &amp; Stage</th>
                    <th>Advantage</th>
                    <th>{duelResult.countryA}</th>
                    <th>{duelResult.countryB}</th>
                  </tr>
                </thead>
                <tbody>
                  {duelResult.sharpGapStages.slice(0, 18).map((gap) => (
                    <tr key={`${gap.technologyId}:${gap.stageId}`}>
                      <td>
                        <strong>{gap.techShortLabel}</strong> · S
                        {gap.stageOrder} ({gap.stageShortName})
                      </td>
                      <td>
                        <strong>
                          {gap.leader === "A"
                            ? duelResult.countryA
                            : duelResult.countryB}
                        </strong>
                      </td>
                      <td>
                        {DEPTH_LEVEL_LABELS[gap.levelA]} ({gap.metricA})
                      </td>
                      <td>
                        {DEPTH_LEVEL_LABELS[gap.levelB]} ({gap.metricB})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* ============ SECTION 5: FULL NUMBERED PRIMARY BIBLIOGRAPHY ============ */}
          <section className="br-section br-bibliography">
            <h2>
              5. Numbered Primary Bibliography ({bibModel.list.length} Verified
              Sources)
            </h2>
            <ol className="br-bib-list">
              {bibModel.list.map((item) => (
                <li key={item.url} value={item.index}>
                  <strong>{item.publisher}</strong> — {item.title} (
                  {item.date}; {item.locator}; {item.status}).{" "}
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.url}
                    <ArrowUpRight
                      size={11}
                      className="no-print"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ol>
          </section>
        </article>
      </div>
    </div>
  );
}
