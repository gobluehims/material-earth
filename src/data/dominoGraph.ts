import {
  BYPRODUCT_CASCADES,
  ENGINEERING_SUBSTITUTIONS,
  HIDDEN_CHAMPIONS,
  hiddenChampionById,
  type ByproductCascadeModel,
  type EngineeringSubstitution,
  type HiddenChampion,
} from "./intel-overlays";
import {
  runCompoundDualShock,
  runSingleCompanyShock,
  traceByproductCascade,
} from "./intel-overlays/domino";
import {
  runStressTest,
  STRESS_TEST_PRESETS,
  TECHNOLOGY_META_BY_ID,
  type StressTestAffectedStage,
} from "./supply-chains/atlas";
import { buildCountryDossier } from "./countryDossier";

export type DominoTriggerKind = "country" | "dual" | "company" | "byproduct";

export type DominoNodeKind = "trigger" | "choke" | "mid" | "end" | "escape";

export interface DominoGraphNode {
  id: string;
  tier: 0 | 1 | 2 | 3 | 4;
  kind: DominoNodeKind;
  label: string;
  sublabel: string;
  metric: string;
  detail: string;
  sourceLabel: string;
  sourceUrl: string;
  isDoubleHit?: boolean;
  isSingularity?: boolean;
  /** Optional 1-click navigation jump onto the 3D Earth */
  jump?: {
    kind: "tech" | "country" | "champion" | "truth";
    techId?: string;
    variantId?: string;
    stageId?: string;
    country?: string;
    championId?: string;
  };
}

export interface DominoGraphEdge {
  from: string;
  to: string;
  isEscape?: boolean;
  isDoubleHit?: boolean;
}

export interface DominoGraphModel {
  triggerKind: DominoTriggerKind;
  title: string;
  subtitle: string;
  tierLabels: [string, string, string, string, string];
  firewallNote: string;
  nodes: DominoGraphNode[];
  edges: DominoGraphEdge[];
  summaryStats: {
    chokedInputs: number;
    midstreamHits: number;
    techsImpacted: number;
    escapeHatches: number;
    vanishedBackups?: number;
  };
}

function shortCountryName(country: string): string {
  return country === "Democratic Republic of the Congo" ? "DRC" : country;
}

function truncate(text: string, max = 24): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function pickEscapeHatches(techIds: string[], limit = 2): EngineeringSubstitution[] {
  const seen = new Set<string>();
  const out: EngineeringSubstitution[] = [];
  for (const tid of techIds) {
    for (const sub of ENGINEERING_SUBSTITUTIONS) {
      if (sub.technologyId === tid && !seen.has(sub.id)) {
        seen.add(sub.id);
        out.push(sub);
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

/**
 * Deterministic 4-Tier Causal Domino Mental Map builder.
 * Synthesizes verified Trigger -> Choked Inputs -> Midstream Lines -> End-Use Tech + Escape Hatches
 * for ANY country/preset shock, compound dual-shock, single Hidden Champion company, or host-industry byproduct cascade.
 */
export function buildDominoGraph(params: {
  kind: DominoTriggerKind;
  shockA?: string | null;
  shockB?: string | null;
  championId?: string | null;
  byproductHostId?: string | null;
  byproductDropPct?: number;
}): DominoGraphModel {
  const { kind } = params;

  /* ---------------- 1. SINGLE-COMPANY HIDDEN CHAMPION SHOCK ---------------- */
  if (kind === "company") {
    const hc: HiddenChampion =
      hiddenChampionById(params.championId ?? null) ?? HIDDEN_CHAMPIONS[0];
    const shock = runSingleCompanyShock(hc.id);
    const nodes: DominoGraphNode[] = [];
    const edges: DominoGraphEdge[] = [];

    nodes.push({
      id: "t0",
      tier: 0,
      kind: "trigger",
      label: truncate(hc.company, 22),
      sublabel: truncate(`Public: ${hc.publicIdentity}`, 24),
      metric: hc.country,
      detail: `${hc.company} (${hc.hqCity}, ${hc.country}): publicly known for ${hc.publicIdentity}, yet secretly controls ${hc.secretChokepoint} (${hc.shareDisplay}).`,
      sourceLabel: hc.provenance.locator,
      sourceUrl: hc.provenance.url,
      isSingularity: true,
      jump: { kind: "champion", championId: hc.id },
    });

    // Tier 1: Secret chokepoint + why irreplaceable
    nodes.push({
      id: "c1",
      tier: 1,
      kind: "choke",
      label: truncate(hc.secretChokepoint, 22),
      sublabel: truncate(hc.shareDisplay, 24),
      metric: "Single-Company Pinch",
      detail: `${hc.whyIrreplaceable}`,
      sourceLabel: hc.provenance.locator,
      sourceUrl: hc.provenance.url,
      isSingularity: true,
      jump: { kind: "champion", championId: hc.id },
    });
    edges.push({ from: "t0", to: "c1" });

    if (hc.vulnerabilityBadges.length > 0) {
      nodes.push({
        id: "c2",
        tier: 1,
        kind: "choke",
        label: "Qualification & IP Lock",
        sublabel: truncate(hc.vulnerabilityBadges.join(" · "), 24),
        metric: "12–24 Mo Swap TTR",
        detail: `${hc.shockSummary} Downstream fab/aerospace qualification typically requires 12–24 months with zero drop-in spares.`,
        sourceLabel: hc.provenance.locator,
        sourceUrl: hc.provenance.url,
        jump: { kind: "country", country: hc.country },
      });
      edges.push({ from: "t0", to: "c2" });
    }

    // Tier 2: Downstream cascade steps (from verified downstreamCascade array)
    const midItems = hc.downstreamCascade.slice(0, 3);
    midItems.forEach((stepText, idx) => {
      const id = `m${idx + 1}`;
      const techId = hc.affectedTechIds[idx % hc.affectedTechIds.length];
      const meta = TECHNOLOGY_META_BY_ID[techId];
      nodes.push({
        id,
        tier: 2,
        kind: "mid",
        label: truncate(stepText.split("—")[0].split(":")[0].trim(), 22),
        sublabel: truncate(meta?.shortLabel ?? techId, 24),
        metric: `Cascade Tier ${idx + 1}`,
        detail: stepText,
        sourceLabel: hc.provenance.locator,
        sourceUrl: hc.provenance.url,
        jump: {
          kind: "tech",
          techId,
          variantId: meta?.defaultVariantId,
          stageId: hc.affectedStageIds[idx] ?? hc.affectedStageIds[0],
        },
      });
      edges.push({ from: "c1", to: id });
      if (nodes.some((n) => n.id === "c2") && idx > 0) {
        edges.push({ from: "c2", to: id });
      }
    });

    // Tier 3: End-use technologies stalled
    const endTechs = hc.affectedTechIds.slice(0, 2);
    endTechs.forEach((tid, idx) => {
      const meta = TECHNOLOGY_META_BY_ID[tid];
      const id = `e${idx + 1}`;
      const facCount = shock?.downstreamFacilities.filter((f) => f.technologyId === tid).length ?? 0;
      nodes.push({
        id,
        tier: 3,
        kind: "end",
        label: truncate(meta?.label ?? tid, 26),
        sublabel: facCount > 0 ? `${facCount} global downstream plants` : "Global OEM assembly stalled",
        metric: "Line-Stop Risk",
        detail: `${hc.company} disruption propagates directly into ${meta?.label ?? tid} (${hc.shockSummary}).`,
        sourceLabel: hc.provenance.locator,
        sourceUrl: hc.provenance.url,
        jump: {
          kind: "tech",
          techId: tid,
          variantId: meta?.defaultVariantId,
          stageId: hc.affectedStageIds[0] ?? "raw-extraction",
        },
      });
      midItems.forEach((_, mIdx) => {
        if (mIdx % endTechs.length === idx || midItems.length === 1) {
          edges.push({ from: `m${mIdx + 1}`, to: id });
        }
      });
    });

    // Tier 4: Escape hatches
    const escapes = pickEscapeHatches(hc.affectedTechIds, 2);
    escapes.forEach((sub, idx) => {
      const id = `b${idx + 1}`;
      nodes.push({
        id,
        tier: 4,
        kind: "escape",
        label: truncate(`Escape: ${sub.alternative}`, 27),
        sublabel: truncate(sub.keyMetricDisplay, 28),
        metric: sub.maturity === "commercial-scale" ? "Commercial" : "Multi-Yr",
        detail: `Bypasses ${sub.chokepointBypassed}: ${sub.materialTradeOff} (${sub.performanceTradeOff})`,
        sourceLabel: sub.provenance.locator,
        sourceUrl: sub.provenance.url,
        jump: {
          kind: "tech",
          techId: sub.technologyId,
          variantId: TECHNOLOGY_META_BY_ID[sub.technologyId]?.defaultVariantId,
          stageId: "recycling",
        },
      });
      edges.push({ from: midItems.length ? `m${Math.min(idx + 1, midItems.length)}` : "c1", to: id, isEscape: true });
    });

    return {
      triggerKind: "company",
      title: `Single-Company Domino Map · ${hc.company} (${hc.country})`,
      subtitle: `${hc.publicIdentity} → ${hc.secretChokepoint} (${hc.shareDisplay})`,
      tierLabels: ["T+0 Company", "Hidden Monopoly", "Midstream Freeze", "Tech Fallout", "Escape Hatches"],
      firewallNote: "DETERMINISTIC PROVENANCE CASCADE · Company share & downstream dependencies traced directly from verified corporate filings, USGS & IEA records.",
      nodes,
      edges,
      summaryStats: {
        chokedInputs: nodes.filter((n) => n.tier === 1).length,
        midstreamHits: midItems.length,
        techsImpacted: hc.affectedTechIds.length,
        escapeHatches: escapes.length,
      },
    };
  }

  /* ---------------- 2. HOST-INDUSTRY BYPRODUCT CASCADE ---------------- */
  if (kind === "byproduct") {
    const hostId = params.byproductHostId ?? BYPRODUCT_CASCADES[0].id;
    const dropPct = params.byproductDropPct ?? 25;
    const trace =
      traceByproductCascade(hostId, dropPct) ??
      traceByproductCascade(BYPRODUCT_CASCADES[0].id, 25)!;
    const model: ByproductCascadeModel = trace.model;
    const nodes: DominoGraphNode[] = [];
    const edges: DominoGraphEdge[] = [];

    nodes.push({
      id: "t0",
      tier: 0,
      kind: "trigger",
      label: truncate(model.hostIndustry, 22),
      sublabel: `Throughput drop −${trace.hostDropPct}%`,
      metric: `Host (${model.hostSymbol})`,
      detail: `${model.hostShareSummary} ${trace.simulatedCompanionShortfallNote}`,
      sourceLabel: model.provenance.locator,
      sourceUrl: model.provenance.url,
    });

    // Tier 1: Companion ripples
    const ripples = model.ripples.slice(0, 3);
    ripples.forEach((rip, idx) => {
      const id = `c${idx + 1}`;
      nodes.push({
        id,
        tier: 1,
        kind: "choke",
        label: truncate(rip.companionMaterial, 22),
        sublabel: truncate(`${rip.companionalityDisplay} companion`, 24),
        metric: `≈ −${trace.hostDropPct}% Supply`,
        detail: `${rip.companionMaterial} (${rip.companionalityDisplay} host-dependent): ${rip.mechanism}`,
        sourceLabel: model.provenance.locator,
        sourceUrl: model.provenance.url,
        isSingularity: rip.impactSeverity === "critical",
      });
      edges.push({ from: "t0", to: id });
    });

    // Tier 2: Affected midstream chains
    const uniqueTechs = trace.affectedTechIds.slice(0, 3);
    uniqueTechs.forEach((tid, idx) => {
      const meta = TECHNOLOGY_META_BY_ID[tid];
      const id = `m${idx + 1}`;
      const facCount = trace.affectedFacilities.filter((f) => f.technologyId === tid).length;
      nodes.push({
        id,
        tier: 2,
        kind: "mid",
        label: truncate(`${meta?.shortLabel ?? tid} Midstream`, 22),
        sublabel: `${facCount} upstream/midstream plants`,
        metric: "Byproduct Starved",
        detail: `${meta?.label ?? tid} cannot scale companion supply standalone when ${model.hostIndustry} contracts.`,
        sourceLabel: model.provenance.locator,
        sourceUrl: model.provenance.url,
        jump: {
          kind: "tech",
          techId: tid,
          variantId: meta?.defaultVariantId,
          stageId: "raw-extraction",
        },
      });
      ripples.forEach((rip, rIdx) => {
        if (rip.affectedTechIds.includes(tid)) {
          edges.push({ from: `c${rIdx + 1}`, to: id });
        }
      });
      if (!edges.some((e) => e.to === id)) {
        edges.push({ from: "c1", to: id });
      }
    });

    // Tier 3: End-use fallout
    const endTechs = uniqueTechs.slice(0, 2);
    endTechs.forEach((tid, idx) => {
      const meta = TECHNOLOGY_META_BY_ID[tid];
      const id = `e${idx + 1}`;
      nodes.push({
        id,
        tier: 3,
        kind: "end",
        label: truncate(meta?.label ?? tid, 26),
        sublabel: "Inelastic companion cliff",
        metric: `−${trace.hostDropPct}% Host Shock`,
        detail: `End-use ${meta?.label ?? tid} output tightens immediately because primary mining of the companion metal does not exist at scale.`,
        sourceLabel: model.provenance.locator,
        sourceUrl: model.provenance.url,
        jump: {
          kind: "tech",
          techId: tid,
          variantId: meta?.defaultVariantId,
          stageId: "raw-extraction",
        },
      });
      edges.push({ from: `m${idx + 1}`, to: id });
    });

    // Tier 4: Escape hatches
    const escapes = pickEscapeHatches(trace.affectedTechIds, 2);
    escapes.forEach((sub, idx) => {
      const id = `b${idx + 1}`;
      nodes.push({
        id,
        tier: 4,
        kind: "escape",
        label: truncate(`Escape: ${sub.alternative}`, 27),
        sublabel: truncate(sub.keyMetricDisplay, 28),
        metric: sub.maturity === "commercial-scale" ? "Commercial" : "Scaling",
        detail: `Bypasses ${sub.chokepointBypassed}: ${sub.materialTradeOff}`,
        sourceLabel: sub.provenance.locator,
        sourceUrl: sub.provenance.url,
        jump: {
          kind: "tech",
          techId: sub.technologyId,
          variantId: TECHNOLOGY_META_BY_ID[sub.technologyId]?.defaultVariantId,
          stageId: "recycling",
        },
      });
      edges.push({ from: `m${Math.min(idx + 1, uniqueTechs.length)}`, to: id, isEscape: true });
    });

    return {
      triggerKind: "byproduct",
      title: `Host-Industry Byproduct Cascade · ${model.hostIndustry} (−${trace.hostDropPct}%)`,
      subtitle: model.hostShareSummary,
      tierLabels: ["T+0 Host Drop", "Companion Starved", "Midstream Pinch", "Tech Collision", "Escape Hatches"],
      firewallNote: "SCENARIO SIMULATION (Nassar/USGS 2015 & Maslin/UCL 2022) · Empirical host-byproduct shares paired with linear throughput-drop stress parameter.",
      nodes,
      edges,
      summaryStats: {
        chokedInputs: ripples.length,
        midstreamHits: uniqueTechs.length,
        techsImpacted: trace.affectedTechIds.length,
        escapeHatches: escapes.length,
      },
    };
  }

  /* ---------------- 3. COMPOUND DUAL-SHOCK WARGAME ---------------- */
  if (kind === "dual" && params.shockA && params.shockB) {
    const dual = runCompoundDualShock(params.shockA, params.shockB);
    if (dual) {
      const nodes: DominoGraphNode[] = [];
      const edges: DominoGraphEdge[] = [];

      nodes.push({
        id: "t0",
        tier: 0,
        kind: "trigger",
        label: truncate(`A: ${shortCountryName(dual.resultA.country)}`, 22),
        sublabel: `${dual.resultA.affectedStages.length} stages exposed`,
        metric: dual.resultA.peakStage?.sharePct ? `Peak ${dual.resultA.peakStage.sharePct}%` : "Shock A",
        detail: `${dual.resultA.preset?.label ?? dual.resultA.country}: ${dual.resultA.affectedTechIds.length} technologies exposed across ${dual.resultA.affectedStages.length} stages.`,
        sourceLabel: dual.resultA.peakStage?.provenance.locator ?? "Material Earth",
        sourceUrl: dual.resultA.peakStage?.provenance.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
        jump: { kind: "country", country: dual.resultA.country },
      });
      nodes.push({
        id: "t1",
        tier: 0,
        kind: "trigger",
        label: truncate(`B: ${shortCountryName(dual.resultB.country)}`, 22),
        sublabel: `${dual.resultB.affectedStages.length} stages exposed`,
        metric: dual.resultB.peakStage?.sharePct ? `Peak ${dual.resultB.peakStage.sharePct}%` : "Shock B",
        detail: `${dual.resultB.preset?.label ?? dual.resultB.country}: ${dual.resultB.affectedTechIds.length} technologies exposed across ${dual.resultB.affectedStages.length} stages.`,
        sourceLabel: dual.resultB.peakStage?.provenance.locator ?? "Material Earth",
        sourceUrl: dual.resultB.peakStage?.provenance.url ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
        jump: { kind: "country", country: dual.resultB.country },
      });

      // Tier 1: Overlapping double-hit stages first, then top single stages
      const overlaps = dual.overlappingStages.slice(0, 2);
      const topA = dual.resultA.affectedStages.find(
        (s) => !overlaps.some((o) => o.key === s.key),
      );
      const topB = dual.resultB.affectedStages.find(
        (s) => !overlaps.some((o) => o.key === s.key),
      );

      let cIdx = 0;
      const tier1Ids: Array<{ id: string; techId: string; stageId: string; isOverlap: boolean }> = [];
      for (const ov of overlaps) {
        cIdx += 1;
        const id = `c${cIdx}`;
        tier1Ids.push({ id, techId: ov.technologyId, stageId: ov.stageId, isOverlap: true });
        nodes.push({
          id,
          tier: 1,
          kind: "choke",
          label: truncate(`${ov.techShortLabel} S${ov.stageOrder}`, 22),
          sublabel: truncate(ov.stageShortName, 24),
          metric: ov.combinedSharePct !== null ? `${ov.combinedSharePct.toFixed(0)}% DUAL HIT` : "DOUBLE HIT",
          detail: `OVERLAPPING DUAL-SHOCK COLLISION in ${ov.techShortLabel} Stage ${ov.stageOrder}: ${dual.resultA.country} (${ov.exposureA.shareDisplay}) + ${dual.resultB.country} (${ov.exposureB.shareDisplay}) hit the exact same bottleneck simultaneously.`,
          sourceLabel: ov.exposureA.provenance.locator,
          sourceUrl: ov.exposureA.provenance.url,
          isDoubleHit: true,
          jump: {
            kind: "tech",
            techId: ov.technologyId,
            variantId: ov.defaultVariantId,
            stageId: ov.stageId,
          },
        });
        edges.push({ from: "t0", to: id, isDoubleHit: true });
        edges.push({ from: "t1", to: id, isDoubleHit: true });
      }
      if (topA && cIdx < 3) {
        cIdx += 1;
        const id = `c${cIdx}`;
        tier1Ids.push({ id, techId: topA.technologyId, stageId: topA.stageId, isOverlap: false });
        nodes.push({
          id,
          tier: 1,
          kind: "choke",
          label: truncate(`${topA.techShortLabel} S${topA.stageOrder}`, 22),
          sublabel: truncate(topA.stageShortName, 24),
          metric: truncate(topA.shareDisplay, 20),
          detail: `${dual.resultA.country} exposure in ${topA.techShortLabel}: ${topA.subsegmentLabel} (${topA.shareDisplay}).`,
          sourceLabel: topA.provenance.locator,
          sourceUrl: topA.provenance.url,
          jump: {
            kind: "tech",
            techId: topA.technologyId,
            variantId: topA.defaultVariantId,
            stageId: topA.stageId,
          },
        });
        edges.push({ from: "t0", to: id });
      }
      if (topB && cIdx < 3) {
        cIdx += 1;
        const id = `c${cIdx}`;
        tier1Ids.push({ id, techId: topB.technologyId, stageId: topB.stageId, isOverlap: false });
        nodes.push({
          id,
          tier: 1,
          kind: "choke",
          label: truncate(`${topB.techShortLabel} S${topB.stageOrder}`, 22),
          sublabel: truncate(topB.stageShortName, 24),
          metric: truncate(topB.shareDisplay, 20),
          detail: `${dual.resultB.country} exposure in ${topB.techShortLabel}: ${topB.subsegmentLabel} (${topB.shareDisplay}).`,
          sourceLabel: topB.provenance.locator,
          sourceUrl: topB.provenance.url,
          jump: {
            kind: "tech",
            techId: topB.technologyId,
            variantId: topB.defaultVariantId,
            stageId: topB.stageId,
          },
        });
        edges.push({ from: "t1", to: id });
      }

      // Tier 2: Vanished backups + surviving operating pinch
      nodes.push({
        id: "m1",
        tier: 2,
        kind: "mid",
        label: "Vanished Backup Plants",
        sublabel: `${dual.vanishedBackups.length} ex-country plants lost`,
        metric: `${dual.survivingOperating.length} Survive`,
        detail: `${dual.vanishedBackups.length} facilities that served as backup hubs under a single shock disappear when ${dual.resultA.country} and ${dual.resultB.country} disrupt simultaneously.`,
        sourceLabel: "Material Earth 208-Plant Atlas",
        sourceUrl: "https://iea.blob.core.windows.net/assets/19c60aa0-ee07-4a20-a138-33c967ac5008/GlobalCriticalMineralsOutlook2026.pdf",
        isDoubleHit: dual.vanishedBackups.length > 0,
      });
      nodes.push({
        id: "m2",
        tier: 2,
        kind: "mid",
        label: "Stalled Pipeline Wall",
        sublabel: `${dual.survivingStalled.length} stalled · ${dual.survivingPipeline.length} ramping`,
        metric: `${dual.combinedAffectedStages.length} Stages Hit`,
        detail: `${dual.combinedAffectedStages.length} supply-chain stages face concurrent bottlenecks while ${dual.survivingStalled.length} Western backup plants remain paused/care-and-maintenance.`,
        sourceLabel: "SEC 10-K · IEA GCMO 2026",
        sourceUrl: "https://iea.blob.core.windows.net/assets/19c60aa0-ee07-4a20-a138-33c967ac5008/GlobalCriticalMineralsOutlook2026.pdf",
      });
      for (const c of tier1Ids) {
        edges.push({ from: c.id, to: "m1", isDoubleHit: c.isOverlap });
        edges.push({ from: c.id, to: "m2" });
      }

      // Tier 3: Top affected technologies
      const topTechs = Array.from(
        new Set([
          ...overlaps.map((o) => o.technologyId),
          ...dual.combinedAffectedTechIds,
        ]),
      ).slice(0, 2);
      topTechs.forEach((tid, idx) => {
        const meta = TECHNOLOGY_META_BY_ID[tid];
        const id = `e${idx + 1}`;
        nodes.push({
          id,
          tier: 3,
          kind: "end",
          label: truncate(meta?.label ?? tid, 26),
          sublabel: `${dual.combinedAffectedTechIds.length} total chains exposed`,
          metric: overlaps.some((o) => o.technologyId === tid) ? "Dual Collision" : "Compound Pinch",
          detail: `${meta?.label ?? tid} is directly exposed under simultaneous ${dual.resultA.country} + ${dual.resultB.country} disruption.`,
          sourceLabel: "Material Earth Domino Engine",
          sourceUrl: "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
          isDoubleHit: overlaps.some((o) => o.technologyId === tid),
          jump: {
            kind: "tech",
            techId: tid,
            variantId: meta?.defaultVariantId,
            stageId: "raw-extraction",
          },
        });
        edges.push({ from: "m1", to: id, isDoubleHit: overlaps.some((o) => o.technologyId === tid) });
        edges.push({ from: "m2", to: id });
      });

      // Tier 4: Escape hatches
      const escapes = pickEscapeHatches(topTechs, 2);
      escapes.forEach((sub, idx) => {
        const id = `b${idx + 1}`;
        nodes.push({
          id,
          tier: 4,
          kind: "escape",
          label: truncate(`Escape: ${sub.alternative}`, 27),
          sublabel: truncate(sub.keyMetricDisplay, 28),
          metric: sub.maturity === "commercial-scale" ? "Commercial" : "Scaling",
          detail: `Bypasses ${sub.chokepointBypassed}: ${sub.materialTradeOff}`,
          sourceLabel: sub.provenance.locator,
          sourceUrl: sub.provenance.url,
          jump: {
            kind: "tech",
            techId: sub.technologyId,
            variantId: TECHNOLOGY_META_BY_ID[sub.technologyId]?.defaultVariantId,
            stageId: "recycling",
          },
        });
        edges.push({ from: "m2", to: id, isEscape: true });
      });

      return {
        triggerKind: "dual",
        title: `Compound Dual-Shock Map · ${dual.resultA.country} + ${dual.resultB.country}`,
        subtitle: `${dual.overlappingStages.length} double-hit overlapping stages · ${dual.vanishedBackups.length} vanished ex-country backup plants`,
        tierLabels: ["T+0 Dual Trigger", "Double-Hit Stages", "Backup Collapse", "Tech Fallout", "Escape Hatches"],
        firewallNote: "DETERMINISTIC DUAL-SHOCK INTERSECTION · Directly intersects verified country stage shares & facility locations across all 15 Material Earth chains.",
        nodes,
        edges,
        summaryStats: {
          chokedInputs: tier1Ids.length,
          midstreamHits: 2,
          techsImpacted: dual.combinedAffectedTechIds.length,
          escapeHatches: escapes.length,
          vanishedBackups: dual.vanishedBackups.length,
        },
      };
    }
  }

  /* ---------------- 4. SINGLE-COUNTRY / PRESET SHOCK ---------------- */
  const rawTarget = params.shockA ?? "china-export-controls";
  const cleanTarget = rawTarget.startsWith("country:") ? rawTarget.slice(8) : rawTarget;
  const preset = STRESS_TEST_PRESETS.find((p) => p.id === cleanTarget);
  const stress = runStressTest(cleanTarget);
  const dossier = buildCountryDossier(stress.country);
  const nodes: DominoGraphNode[] = [];
  const edges: DominoGraphEdge[] = [];

  nodes.push({
    id: "t0",
    tier: 0,
    kind: "trigger",
    label: truncate(preset ? preset.shortLabel : `${stress.country} Cutoff`, 22),
    sublabel: truncate(stress.country, 24),
    metric: stress.peakStage?.sharePct
      ? `Peak ${stress.peakStage.sharePct}%`
      : `${stress.affectedStages.length} Stages`,
    detail:
      preset?.contextNote ??
      dossier.specialNuanceNote ??
      dossier.executiveSummary,
    sourceLabel: stress.peakStage?.provenance.locator ?? "USGS MCS 2026",
    sourceUrl:
      stress.peakStage?.provenance.url ??
      "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
    jump: { kind: "country", country: stress.country },
  });

  // Deduplicate top 3 distinct technologies/stages for Tier 1 choked inputs
  const pickedStages: StressTestAffectedStage[] = [];
  const seenTechForT1 = new Set<string>();
  for (const st of stress.affectedStages) {
    if (pickedStages.length >= 3) break;
    if (seenTechForT1.has(st.technologyId) && stress.affectedTechIds.length >= 3) continue;
    seenTechForT1.add(st.technologyId);
    pickedStages.push(st);
  }
  if (!pickedStages.length) {
    // Fallback for nuanced countries (e.g., Ukraine / Bolivia) using dossier holdings
    const topMin = dossier.mineralHoldings[0];
    nodes.push({
      id: "c1",
      tier: 1,
      kind: "choke",
      label: truncate(topMin ? `${topMin.materialName} (${topMin.symbol})` : "Regional Niche Supply", 22),
      sublabel: truncate(topMin ? topMin.displayValue : "Specialized corridor", 24),
      metric: topMin?.worldSharePct ? `${topMin.worldSharePct}% World` : "Niche Chokepoint",
      detail: dossier.specialNuanceNote ?? dossier.executiveSummary,
      sourceLabel: topMin?.sourceTitle ?? "USGS MCS 2026",
      sourceUrl: topMin?.sourceUrl ?? "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
      jump: { kind: "country", country: stress.country },
    });
    edges.push({ from: "t0", to: "c1" });
  } else {
    pickedStages.forEach((st, idx) => {
      const id = `c${idx + 1}`;
      nodes.push({
        id,
        tier: 1,
        kind: "choke",
        label: truncate(`${st.techShortLabel} · S${st.stageOrder}`, 22),
        sublabel: truncate(st.stageShortName, 24),
        metric: truncate(st.shareDisplay, 20),
        detail: `${st.subsegmentLabel}: ${stress.country} accounts for ${st.shareDisplay}. Ex-country operating hubs: ${st.exCountryOperatingCount}, pipeline: ${st.exCountryPipelineCount}.`,
        sourceLabel: st.provenance.locator,
        sourceUrl: st.provenance.url,
        isSingularity: (st.sharePct ?? 0) >= 85 || st.exCountryOperatingCount === 0,
        jump: {
          kind: "tech",
          techId: st.technologyId,
          variantId: st.defaultVariantId,
          stageId: st.stageId,
        },
      });
      edges.push({ from: "t0", to: id });
    });
  }

  // Tier 2: Midstream / Backup Resilience nodes
  const midNodes: Array<{ id: string; techId: string }> = [];
  const tier1Chokes = nodes.filter((n) => n.tier === 1);
  if (pickedStages.length > 0) {
    pickedStages.slice(0, 3).forEach((st, idx) => {
      const id = `m${idx + 1}`;
      midNodes.push({ id, techId: st.technologyId });
      const zeroBackup = st.exCountryOperatingCount === 0;
      nodes.push({
        id,
        tier: 2,
        kind: "mid",
        label: truncate(
          zeroBackup
            ? `0 Ex-${stress.country} Hubs`
            : `${st.exCountryOperatingCount} Ex-Country Plants`,
          22,
        ),
        sublabel: truncate(`${st.techShortLabel} Midstream`, 24),
        metric: zeroBackup
          ? "HARD SINGULARITY"
          : `${st.exCountryPipelineCount} Pipeline`,
        detail: zeroBackup
          ? `Hard physical singularity: zero documented operating backup facilities outside ${stress.country} for ${st.techShortLabel} ${st.stageShortName}.`
          : `Outside ${stress.country}, Material Earth tracks ${st.exCountryOperatingCount} operating and ${st.exCountryPipelineCount} ramping/planned facilities in ${st.techShortLabel}.`,
        sourceLabel: st.provenance.locator,
        sourceUrl: st.provenance.url,
        isSingularity: zeroBackup,
        jump: {
          kind: "tech",
          techId: st.technologyId,
          variantId: st.defaultVariantId,
          stageId: st.stageId,
        },
      });
      edges.push({ from: `c${idx + 1}`, to: id });
    });
  } else {
    nodes.push({
      id: "m1",
      tier: 2,
      kind: "mid",
      label: "Regional Logistics Pinch",
      sublabel: `${dossier.facilities.length} mapped facilities`,
      metric: "Selective Ripple",
      detail: dossier.specialNuanceNote ?? dossier.executiveSummary,
      sourceLabel: "Material Earth Country Dossier",
      sourceUrl: "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
      jump: { kind: "country", country: stress.country },
    });
    edges.push({ from: tier1Chokes[0].id, to: "m1" });
    midNodes.push({ id: "m1", techId: dossier.technologiesTouched[0] ?? "batteries" });
  }

  // Tier 3: End-Use Civilization Technologies Hit
  const endTechIds = (
    stress.affectedTechIds.length ? stress.affectedTechIds : dossier.technologiesTouched
  ).slice(0, 2);
  if (!endTechIds.length) endTechIds.push("batteries");

  endTechIds.forEach((tid, idx) => {
    const meta = TECHNOLOGY_META_BY_ID[tid];
    const id = `e${idx + 1}`;
    const techStages = stress.affectedStages.filter((s) => s.technologyId === tid);
    const maxShare = techStages[0]?.sharePct;
    nodes.push({
      id,
      tier: 3,
      kind: "end",
      label: truncate(meta?.label ?? tid, 26),
      sublabel:
        techStages.length > 0
          ? `${techStages.length} of 6 stages exposed`
          : "Secondary material exposure",
      metric: maxShare ? `Up to ${maxShare}% Hit` : "Exposed",
      detail: `${meta?.label ?? tid} faces disruption across ${techStages.map((s) => `S${s.stageOrder} ${s.stageShortName}`).join(", ") || "upstream inputs"} if ${stress.country} halts exports.`,
      sourceLabel: techStages[0]?.provenance.locator ?? "Material Earth",
      sourceUrl:
        techStages[0]?.provenance.url ??
        "https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf",
      jump: {
        kind: "tech",
        techId: tid,
        variantId: meta?.defaultVariantId,
        stageId: techStages[0]?.stageId ?? "raw-extraction",
      },
    });
    midNodes.forEach((m) => {
      if (m.techId === tid) edges.push({ from: m.id, to: id });
    });
    if (!edges.some((e) => e.to === id) && midNodes[0]) {
      edges.push({ from: midNodes[Math.min(idx, midNodes.length - 1)].id, to: id });
    }
  });

  // Tier 4: Green Engineering Escape Hatches
  const escapes = pickEscapeHatches(
    stress.affectedTechIds.length ? stress.affectedTechIds : endTechIds,
    2,
  );
  escapes.forEach((sub, idx) => {
    const id = `b${idx + 1}`;
    nodes.push({
      id,
      tier: 4,
      kind: "escape",
      label: truncate(`Escape: ${sub.alternative}`, 27),
      sublabel: truncate(sub.keyMetricDisplay, 28),
      metric: sub.maturity === "commercial-scale" ? "Commercial" : "Multi-Yr",
      detail: `Engineering Escape Hatch (${sub.baseline} → ${sub.alternative}): ${sub.materialTradeOff} Trade-off: ${sub.performanceTradeOff}`,
      sourceLabel: sub.provenance.locator,
      sourceUrl: sub.provenance.url,
      jump: {
        kind: "tech",
        techId: sub.technologyId,
        variantId: TECHNOLOGY_META_BY_ID[sub.technologyId]?.defaultVariantId,
        stageId: "recycling",
      },
    });
    const srcMid = midNodes.find((m) => m.techId === sub.technologyId) ?? midNodes[Math.min(idx, midNodes.length - 1)];
    if (srcMid) edges.push({ from: srcMid.id, to: id, isEscape: true });
  });

  return {
    triggerKind: "country",
    title: `Causal Domino Mental Map · ${preset ? preset.label : stress.country}`,
    subtitle: `${stress.affectedTechIds.length} of 15 technologies · ${stress.affectedStages.length} exposed stages · ${stress.exCountryAlternatives.operating.length} operating ex-country backups`,
    tierLabels: ["T+0 Trigger", "Choked Inputs", "Midstream Reality", "Tech Fallout", "Escape Hatches"],
    firewallNote:
      "DETERMINISTIC PROVENANCE CASCADE · Every percentage, backup plant count, and engineering escape hatch comes verbatim from Material Earth’s verified USGS, IEA, WNA & SEC records.",
    nodes,
    edges,
    summaryStats: {
      chokedInputs: tier1Chokes.length,
      midstreamHits: midNodes.length,
      techsImpacted: Math.max(1, stress.affectedTechIds.length),
      escapeHatches: escapes.length,
    },
  };
}
