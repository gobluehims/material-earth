import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Compass,
  Factory,
  GitBranch,
  Globe2,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  buildDominoGraph,
  type DominoGraphNode,
  type DominoNodeKind,
  type DominoTriggerKind,
} from "../data/dominoGraph";
import {
  BYPRODUCT_CASCADES,
  DUAL_SHOCK_PRESETS,
  HIDDEN_CHAMPIONS,
} from "../data/intel-overlays";
import {
  STRESS_TEST_PRESETS,
  TECHNOLOGY_META_BY_ID,
} from "../data/supply-chains/atlas";
import { allDossierCountries } from "../data/countryDossier";
import type { State } from "../state";

interface PositionedNode extends DominoGraphNode {
  x: number;
  y: number;
  w: number;
  h: number;
}

const COL_X = [14, 232, 456, 682] as const;
const COL_W = [184, 190, 192, 224] as const;
const SVG_W = 920;
const SVG_H = 344;
const TOP_PAD = 32;
const BOT_PAD = 12;

function layoutNodes(nodes: DominoGraphNode[]): PositionedNode[] {
  const placed: PositionedNode[] = [];

  // Columns 0, 1, 2 map directly to tiers 0, 1, 2; Column 3 stacks tier 3 (end) above tier 4 (escape)
  for (let col = 0; col < 3; col++) {
    const colNodes = nodes.filter((n) => n.tier === col);
    const count = colNodes.length;
    if (!count) continue;
    const availH = SVG_H - TOP_PAD - BOT_PAD;
    const gap = 12;
    const cardH = Math.min(92, Math.floor((availH - gap * (count - 1)) / count));
    const totalH = count * cardH + gap * (count - 1);
    const startY = TOP_PAD + Math.floor((availH - totalH) / 2);
    colNodes.forEach((n, idx) => {
      placed.push({
        ...n,
        x: COL_X[col],
        y: startY + idx * (cardH + gap),
        w: COL_W[col],
        h: cardH,
      });
    });
  }

  // Column 3: End-use impacts (tier 3) + Escape Hatches (tier 4)
  const endNodes = nodes.filter((n) => n.tier === 3);
  const escNodes = nodes.filter((n) => n.tier === 4);
  const col3All = [...endNodes, ...escNodes];
  const count3 = col3All.length;
  if (count3 > 0) {
    const availH = SVG_H - TOP_PAD - BOT_PAD;
    const gap = 10;
    const sectionGap = endNodes.length > 0 && escNodes.length > 0 ? 8 : 0;
    const cardH = Math.min(
      68,
      Math.floor((availH - gap * (count3 - 1) - sectionGap) / count3),
    );
    const totalH = count3 * cardH + gap * (count3 - 1) + sectionGap;
    let curY = TOP_PAD + Math.floor((availH - totalH) / 2);
    endNodes.forEach((n) => {
      placed.push({ ...n, x: COL_X[3], y: curY, w: COL_W[3], h: cardH });
      curY += cardH + gap;
    });
    if (sectionGap) curY += sectionGap;
    escNodes.forEach((n) => {
      placed.push({ ...n, x: COL_X[3], y: curY, w: COL_W[3], h: cardH });
      curY += cardH + gap;
    });
  }

  return placed;
}

function accentForNode(n: DominoGraphNode): string {
  if (n.isDoubleHit) return "#ff5c7c";
  if (n.kind === "trigger") return "#f46363";
  if (n.kind === "choke") return "#f5b041";
  if (n.kind === "mid") return "#60a5fa";
  if (n.kind === "end") return "#f472b6";
  return "#52d69b";
}

function kindBadgeLabel(kind: DominoNodeKind, isDoubleHit?: boolean): string {
  if (isDoubleHit) return "Double-Hit Collision";
  if (kind === "trigger") return "Domino Trigger";
  if (kind === "choke") return "Choked Input";
  if (kind === "mid") return "Midstream Reality";
  if (kind === "end") return "Civilization Impact";
  return "Engineering Escape Hatch";
}

function connectedNodeIds(
  edges: Array<{ from: string; to: string }>,
  startId: string,
): Set<string> {
  const down = new Set([startId]);
  const up = new Set([startId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of edges) {
      if (down.has(e.from) && !down.has(e.to)) {
        down.add(e.to);
        changed = true;
      }
      if (up.has(e.to) && !up.has(e.from)) {
        up.add(e.from);
        changed = true;
      }
    }
  }
  return new Set([...down, ...up]);
}

export function DominoMentalMap({
  state,
  onPatch,
  onJumpToStage,
  onScrollToGlobe,
}: {
  state: State;
  onPatch: (patch: Partial<State>) => void;
  onJumpToStage: (
    technologyId: string,
    variantId: string,
    stageId: string,
    facilityId?: string | null,
  ) => void;
  onScrollToGlobe?: () => void;
}) {
  // Derive initial trigger kind from active app state, while letting user switch freely inside the visual
  const derivedKind: DominoTriggerKind = state.championShockId
    ? "company"
    : state.byproductHostId && !state.intelShock
      ? "byproduct"
      : state.intelShock && state.dualShockB
        ? "dual"
        : "country";

  const [triggerKind, setTriggerKind] = useState<DominoTriggerKind>(derivedKind);
  const [maxTier, setMaxTier] = useState<number>(4);
  const [selectedId, setSelectedId] = useState<string>("t0");
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setTriggerKind(derivedKind);
  }, [derivedKind]);

  const activeChampionId =
    state.championShockId ?? state.selectedChampion ?? HIDDEN_CHAMPIONS[0].id;
  const activeHostId = state.byproductHostId ?? BYPRODUCT_CASCADES[0].id;
  const activeShockA = state.intelShock ?? "china-export-controls";
  const activeShockB =
    state.dualShockB ??
    (activeShockA === "drc-cobalt-shock"
      ? "china-export-controls"
      : "drc-cobalt-shock");

  const graph = useMemo(
    () =>
      buildDominoGraph({
        kind: triggerKind,
        shockA: activeShockA,
        shockB: triggerKind === "dual" ? activeShockB : null,
        championId: activeChampionId,
        byproductHostId: activeHostId,
        byproductDropPct: state.byproductDropPct,
      }),
    [
      triggerKind,
      activeShockA,
      activeShockB,
      activeChampionId,
      activeHostId,
      state.byproductDropPct,
    ],
  );

  const placed = useMemo(() => layoutNodes(graph.nodes), [graph.nodes]);
  const nodeMap = useMemo(
    () => new Map(placed.map((n) => [n.id, n])),
    [placed],
  );

  const effectiveSelectedId = nodeMap.has(selectedId)
    ? selectedId
    : placed[0]?.id ?? "t0";
  const selectedNode = nodeMap.get(effectiveSelectedId);
  const connectedSet = useMemo(
    () => connectedNodeIds(graph.edges, effectiveSelectedId),
    [graph.edges, effectiveSelectedId],
  );

  const stopPlayback = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => () => stopPlayback(), []);

  const playCascade = () => {
    stopPlayback();
    setSelectedId("t0");
    if (state.reducedMotion) {
      setMaxTier(4);
      return;
    }
    setMaxTier(0);
    setIsPlaying(true);
    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      setMaxTier(step);
      if (step >= 4) {
        stopPlayback();
      }
    }, 580);
  };

  const allCountries = useMemo(() => allDossierCountries(), []);

  const switchMode = (next: DominoTriggerKind) => {
    setTriggerKind(next);
    setSelectedId("t0");
    if (next === "company") {
      onPatch({
        intelScope: "global",
        showHiddenChampions: true,
        championShockId: activeChampionId,
        selectedChampion: activeChampionId,
        intelShock: null,
        dualShockB: null,
        byproductHostId: null,
        showShading: true,
        showPlants: true,
        showArcs: true,
      });
    } else if (next === "byproduct") {
      onPatch({
        intelScope: "global",
        byproductHostId: activeHostId,
        intelShock: null,
        dualShockB: null,
        championShockId: null,
        showShading: true,
        showPlants: true,
        showArcs: true,
      });
    } else if (next === "dual") {
      onPatch({
        intelScope: "global",
        intelShock: activeShockA,
        dualShockB: activeShockB,
        championShockId: null,
        byproductHostId: null,
        showShading: true,
        showPlants: true,
        showArcs: true,
      });
    } else {
      onPatch({
        intelScope: "global",
        intelShock: activeShockA,
        dualShockB: null,
        championShockId: null,
        byproductHostId: null,
        showShading: true,
        showPlants: true,
        showArcs: true,
      });
    }
    playCascade();
  };

  const handleJump = (node: DominoGraphNode) => {
    if (!node.jump) return;
    if (node.jump.kind === "tech" && node.jump.techId) {
      const meta = TECHNOLOGY_META_BY_ID[node.jump.techId];
      onJumpToStage(
        node.jump.techId,
        node.jump.variantId ?? meta?.defaultVariantId ?? "nmc",
        node.jump.stageId ?? "raw-extraction",
      );
      onScrollToGlobe?.();
    } else if (node.jump.kind === "country" && node.jump.country) {
      onPatch({
        intelScope: "global",
        intelDeck: "country",
        intelCountry: node.jump.country,
        country: node.jump.country !== "European Union" ? node.jump.country : null,
        autoRotate: false,
      });
      onScrollToGlobe?.();
    } else if (node.jump.kind === "champion" && node.jump.championId) {
      onPatch({
        intelScope: "global",
        intelDeck: "champions",
        showHiddenChampions: true,
        selectedChampion: node.jump.championId,
        championShockId: node.jump.championId,
        autoRotate: false,
      });
      onScrollToGlobe?.();
    }
  };

  const colHeaders = [
    "1 · TRIGGER",
    "2 · CHOKED INPUTS",
    "3 · MIDSTREAM HIT",
    "4 · FALLOUT & ESCAPE HATCHES",
  ];

  return (
    <section
      className="domino-map-card"
      aria-label="Interactive Causal Domino Mental Map"
    >
      <div className="domino-map-head">
        <div>
          <span className="wave-e-kicker">
            <GitBranch size={11} aria-hidden="true" /> CAUSAL DOMINO MENTAL MAP · SYNCED TO 3D EARTH
          </span>
          <h3>{graph.title}</h3>
          <p className="wave-e-muted">{graph.subtitle}</p>
        </div>

        <div className="domino-map-playback">
          <button
            type="button"
            className="primary-button compact domino-play-btn"
            onClick={playCascade}
          >
            {isPlaying ? (
              <RotateCcw size={13} aria-hidden="true" />
            ) : (
              <Play size={13} aria-hidden="true" />
            )}
            {isPlaying ? "Replaying…" : "Play Dominoes"}
          </button>
          <label className="domino-tier-scrubber">
            <span>
              Wave: <strong>{graph.tierLabels[maxTier]}</strong>
            </span>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={maxTier}
              aria-label="Domino cascade tier"
              onChange={(e) => {
                stopPlayback();
                setMaxTier(Number(e.target.value));
              }}
            />
          </label>
        </div>
      </div>

      {/* Mode Switcher + Contextual Entity Picker */}
      <div className="domino-map-controls">
        <div className="domino-mode-pills" role="tablist" aria-label="Domino trigger type">
          <button
            type="button"
            role="tab"
            aria-selected={triggerKind === "country"}
            className={triggerKind === "country" ? "active" : ""}
            onClick={() => switchMode("country")}
          >
            <Globe2 size={13} aria-hidden="true" /> Country / Preset
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={triggerKind === "company"}
            className={triggerKind === "company" ? "active" : ""}
            onClick={() => switchMode("company")}
          >
            <Building2 size={13} aria-hidden="true" /> Single Company ({HIDDEN_CHAMPIONS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={triggerKind === "dual"}
            className={triggerKind === "dual" ? "active" : ""}
            onClick={() => switchMode("dual")}
          >
            <Zap size={13} aria-hidden="true" /> Dual-Shock Collision
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={triggerKind === "byproduct"}
            className={triggerKind === "byproduct" ? "active" : ""}
            onClick={() => switchMode("byproduct")}
          >
            <Factory size={13} aria-hidden="true" /> Byproduct Host ({BYPRODUCT_CASCADES.length})
          </button>
        </div>

        <div className="domino-entity-picker">
          {triggerKind === "country" && (
            <select
              aria-label="Select country or shock preset"
              value={activeShockA}
              onChange={(e) => {
                const v = e.target.value;
                onPatch({
                  intelScope: "global",
                  intelShock: v,
                  dualShockB: null,
                  championShockId: null,
                  byproductHostId: null,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                });
                playCascade();
              }}
            >
              <optgroup label="Verified Crisis Presets (8)">
                {STRESS_TEST_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Any Country Disruption (35+)">
                {allCountries.map((c) => (
                  <option key={c} value={`country:${c}`}>
                    {c} — Export / Supply Cutoff
                  </option>
                ))}
              </optgroup>
            </select>
          )}

          {triggerKind === "company" && (
            <select
              aria-label="Select Hidden Champion company"
              value={activeChampionId}
              onChange={(e) => {
                const id = e.target.value;
                onPatch({
                  intelScope: "global",
                  showHiddenChampions: true,
                  championShockId: id,
                  selectedChampion: id,
                  intelShock: null,
                  dualShockB: null,
                  byproductHostId: null,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                });
                playCascade();
              }}
            >
              {HIDDEN_CHAMPIONS.map((hc) => (
                <option key={hc.id} value={hc.id}>
                  {hc.company} ({hc.country}) — {hc.secretChokepoint}
                </option>
              ))}
            </select>
          )}

          {triggerKind === "dual" && (
            <select
              aria-label="Select compound dual-shock preset"
              value={
                DUAL_SHOCK_PRESETS.find(
                  (d) => d.shockA === activeShockA && d.shockB === activeShockB,
                )?.id ?? DUAL_SHOCK_PRESETS[0].id
              }
              onChange={(e) => {
                const preset = DUAL_SHOCK_PRESETS.find(
                  (d) => d.id === e.target.value,
                );
                if (!preset) return;
                onPatch({
                  intelScope: "global",
                  intelShock: preset.shockA,
                  dualShockB: preset.shockB,
                  championShockId: null,
                  byproductHostId: null,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                });
                playCascade();
              }}
            >
              {DUAL_SHOCK_PRESETS.map((dp) => (
                <option key={dp.id} value={dp.id}>
                  {dp.label}
                </option>
              ))}
            </select>
          )}

          {triggerKind === "byproduct" && (
            <select
              aria-label="Select host-industry cascade"
              value={activeHostId}
              onChange={(e) => {
                onPatch({
                  intelScope: "global",
                  byproductHostId: e.target.value,
                  intelShock: null,
                  dualShockB: null,
                  championShockId: null,
                  showShading: true,
                  showPlants: true,
                  showArcs: true,
                });
                playCascade();
              }}
            >
              {BYPRODUCT_CASCADES.map((bc) => (
                <option key={bc.id} value={bc.id}>
                  {bc.hostIndustry} (−{state.byproductDropPct}%)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Interactive SVG Causal Domino Canvas */}
      <div className="domino-svg-scroll">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="domino-svg"
          role="img"
          aria-label={`${graph.title}. Click any node to trace upstream cause and downstream fallout.`}
        >
          {/* Subtle column guide headers */}
          {colHeaders.map((label, idx) => (
            <text
              key={label}
              x={COL_X[idx]}
              y={18}
              className="domino-col-head"
            >
              {label}
            </text>
          ))}

          {/* Animated Bézier domino connectors */}
          {graph.edges.map((edge, idx) => {
            const a = nodeMap.get(edge.from);
            const b = nodeMap.get(edge.to);
            if (!a || !b) return null;
            const active = b.tier <= maxTier;
            const inPath =
              connectedSet.has(edge.from) && connectedSet.has(edge.to);
            const x1 = a.x + a.w;
            const y1 = a.y + a.h / 2;
            const x2 = b.x;
            const y2 = b.y + b.h / 2;
            const cx = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
            const stroke = edge.isEscape
              ? "#52d69b"
              : edge.isDoubleHit
                ? "#ff5c7c"
                : accentForNode(a);
            const opacity = !active ? 0.12 : inPath ? 0.92 : 0.24;
            const cls =
              active && inPath && !state.reducedMotion
                ? "domino-edge domino-edge-flow"
                : "domino-edge";
            return (
              <path
                key={`${edge.from}-${edge.to}-${idx}`}
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={inPath && active ? 2.4 : 1.4}
                opacity={opacity}
                className={cls}
              />
            );
          })}

          {/* Clickable Domino Nodes */}
          {placed.map((n) => {
            const active = n.tier <= maxTier;
            const isSel = n.id === effectiveSelectedId;
            const inPath = connectedSet.has(n.id);
            const stroke = accentForNode(n);
            const opacity = !active ? 0.22 : inPath ? 1 : 0.36;
            const compact = n.h < 64;
            return (
              <g
                key={n.id}
                className="domino-node-g"
                opacity={opacity}
                role="button"
                tabIndex={0}
                aria-label={`${n.label}: ${n.metric}`}
                onClick={() => {
                  setSelectedId(n.id);
                  if (n.tier > maxTier) {
                    stopPlayback();
                    setMaxTier(n.tier);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(n.id);
                    if (n.tier > maxTier) {
                      stopPlayback();
                      setMaxTier(n.tier);
                    }
                  }
                }}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={10}
                  fill={isSel ? "rgba(22, 42, 52, 0.96)" : "rgba(11, 21, 28, 0.92)"}
                  stroke={stroke}
                  strokeWidth={isSel ? 2.3 : 1.2}
                  strokeDasharray={n.kind === "escape" ? "5 3" : undefined}
                />
                <rect
                  x={n.x}
                  y={n.y}
                  width={4}
                  height={n.h}
                  rx={2}
                  fill={stroke}
                />
                <text
                  x={n.x + 12}
                  y={n.y + (compact ? 17 : 21)}
                  fill="#f0f6f3"
                  fontSize={12}
                  fontWeight={700}
                >
                  {n.label}
                </text>
                <text
                  x={n.x + 12}
                  y={n.y + (compact ? 33 : 38)}
                  fill="#9eb8c2"
                  fontSize={11}
                >
                  {n.sublabel}
                </text>
                <text
                  x={n.x + 12}
                  y={n.y + n.h - 9}
                  fill={stroke}
                  fontSize={11.2}
                  fontWeight={700}
                >
                  {n.metric}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Domino Node Grounded Detail Readout + 3D Earth Jump */}
      {selectedNode && (
        <div className="domino-detail-footer">
          <div className="domino-detail-copy">
            <span
              className="domino-detail-badge"
              style={{
                borderColor: accentForNode(selectedNode),
                color: accentForNode(selectedNode),
              }}
            >
              {selectedNode.isSingularity ? (
                <ShieldAlert size={11} aria-hidden="true" />
              ) : (
                <Sparkles size={11} aria-hidden="true" />
              )}
              {kindBadgeLabel(selectedNode.kind, selectedNode.isDoubleHit)}
            </span>
            <p>
              <strong>{selectedNode.label}:</strong> {selectedNode.detail}
            </p>
          </div>
          <div className="domino-detail-actions">
            <a
              href={selectedNode.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="wave-e-src-link"
            >
              {selectedNode.sourceLabel}
              <ArrowUpRight size={12} aria-hidden="true" />
            </a>
            {selectedNode.jump && (
              <button
                type="button"
                className="ghost-button compact"
                onClick={() => handleJump(selectedNode)}
              >
                <Compass size={12} aria-hidden="true" />
                Inspect on 3D Earth
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      <p className="domino-firewall-foot">{graph.firewallNote}</p>
    </section>
  );
}
