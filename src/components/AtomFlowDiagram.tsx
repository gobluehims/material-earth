import { useId, useMemo } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import type { TechnologySupplyChain } from "../data/supply-chains";
import {
  leaderboardEntryForStage,
  technologyCircularitySummary,
} from "../data/supply-chains/atlas";

function splitLabelLines(text: string, maxChars = 17): [string, string] {
  if (text.length <= maxChars) return [text, ""];
  const words = text.split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const word of words) {
    if (!line1) {
      line1 = word;
    } else if ((line1 + " " + word).length <= maxChars) {
      line1 += " " + word;
    } else {
      line2 = line2 ? `${line2} ${word}` : word;
    }
  }
  if (line2.length > maxChars + 3) {
    line2 = `${line2.slice(0, maxChars + 1).trimEnd()}…`;
  }
  return [line1, line2];
}

function shortCountryName(country: string): string {
  if (country === "United States") return "U.S.";
  if (country === "European Union") return "EU";
  if (country === "South Africa") return "S. Africa";
  if (country === "South Korea") return "S. Korea";
  if (country === "United Kingdom") return "U.K.";
  if (country === "Democratic Republic of the Congo") return "DRC";
  if (country.startsWith("Southern Africa")) return "S. Africa/Zim";
  return country.length > 12 ? `${country.slice(0, 11)}…` : country;
}

const LOOP_COLORS = {
  strong: "#73d69d",
  moderate: "#6bc5d2",
  nascent: "#e6b86a",
  zero: "#d9827b",
} as const;

export function AtomFlowDiagram({
  chain,
  activeStageId,
  countsByStage,
  reducedMotion = false,
  onStage,
}: {
  chain: TechnologySupplyChain;
  activeStageId: string;
  countsByStage: Record<string, number>;
  reducedMotion?: boolean;
  onStage: (stageId: string) => void;
}) {
  const uid = useId().replaceAll(":", "");
  const circularity = useMemo(
    () => technologyCircularitySummary(chain),
    [chain],
  );
  const loopColor = LOOP_COLORS[circularity.tone];

  const nodes = useMemo(
    () =>
      chain.stages.map((st, idx) => {
        const entry = leaderboardEntryForStage(chain.technologyId, st.id);
        const [line1, line2] = splitLabelLines(st.shortName);
        return {
          stage: st,
          x: 16 + idx * 158,
          y: 18,
          w: 138,
          h: 112,
          line1,
          line2,
          plants: countsByStage[st.id] ?? 0,
          sharePct: entry?.sharePct ?? null,
          topCountry: entry?.topCountry ?? null,
          basis: entry?.basis ?? "qualitative",
        };
      }),
    [chain, countsByStage],
  );

  const stage2Node = nodes[1];
  const stage6Node = nodes[nodes.length - 1];
  const s6Cx = stage6Node.x + stage6Node.w / 2;
  const s6Bottom = stage6Node.y + stage6Node.h;
  const s2Cx = stage2Node.x + stage2Node.w / 2;
  const s2Bottom = stage2Node.y + stage2Node.h;
  const loopPath = `M ${s6Cx} ${s6Bottom + 4} C ${s6Cx} 206, ${s2Cx} 206, ${s2Cx} ${s2Bottom + 8}`;
  const midX = (s6Cx + s2Cx) / 2;

  return (
    <section
      className={`atom-flow-card${reducedMotion ? " reduced-motion" : ""}`}
      aria-label={`Follow the atom flow and circularity diagram for ${chain.title}`}
    >
      <div className="atom-flow-head">
        <div>
          <span className="sc-kicker">
            <RefreshCw size={12} aria-hidden="true" /> Follow the Atom ·
            6-Stage Concentration &amp; Circularity Loop
          </span>
          <h4>From geological extraction through refining, fabrication &amp; recovery</h4>
        </div>
        <div className={`atom-loop-badge atom-tone-${circularity.tone}`}>
          <span>{circularity.loopLabel}</span>
          <a
            href={circularity.provenance.url}
            target="_blank"
            rel="noreferrer"
            title={`${circularity.display} — ${circularity.provenance.scope}`}
          >
            {circularity.provenance.date}
            <ArrowUpRight size={11} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="atom-flow-scroll">
        <svg
          className="atom-flow-svg"
          viewBox="0 0 960 226"
          role="group"
          aria-label="Interactive six-stage supply chain flow diagram"
        >
          <defs>
            <marker
              id={`arrow-${uid}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c969b" />
            </marker>
            <marker
              id={`loop-arrow-${uid}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill={loopColor} />
            </marker>
            <linearGradient
              id={`loop-grad-${uid}`}
              x1="100%"
              y1="0%"
              x2="0%"
              y2="0%"
            >
              <stop offset="0%" stopColor={loopColor} stopOpacity="0.95" />
              <stop offset="50%" stopColor={loopColor} stopOpacity="0.72" />
              <stop offset="100%" stopColor={loopColor} stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Forward stage connectors S1 -> S6 */}
          {nodes.slice(0, -1).map((node, i) => {
            const next = nodes[i + 1];
            const y = node.y + node.h / 2;
            const x1 = node.x + node.w + 2;
            const x2 = next.x - 4;
            const activeBridge =
              node.stage.id === activeStageId ||
              next.stage.id === activeStageId;
            return (
              <g key={`link-${node.stage.id}`}>
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={activeBridge ? node.stage.accent : "#3c545b"}
                  strokeWidth={activeBridge ? 2.2 : 1.6}
                  markerEnd={`url(#arrow-${uid})`}
                />
                {!reducedMotion && (
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2 - 4}
                    y2={y}
                    className="atom-flow-pulse"
                    stroke={activeBridge ? node.stage.accent : "#8fb0b6"}
                    strokeWidth="2"
                    strokeDasharray="4 6"
                  />
                )}
              </g>
            );
          })}

          {/* Circularity return loop: Stage 6 Recycling -> Stage 2 Refining */}
          <path
            d={loopPath}
            fill="none"
            stroke={`url(#loop-grad-${uid})`}
            strokeWidth={circularity.tone === "zero" ? 1.6 : 2.3}
            strokeDasharray={
              circularity.tone === "strong"
                ? undefined
                : circularity.tone === "moderate"
                  ? "8 5"
                  : "4 5"
            }
            markerEnd={`url(#loop-arrow-${uid})`}
            opacity={circularity.tone === "zero" ? 0.68 : 0.92}
          />
          {!reducedMotion && circularity.tone !== "zero" && (
            <path
              d={loopPath}
              fill="none"
              className="atom-loop-stream"
              stroke="#ffffff"
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeDasharray="5 18"
            />
          )}

          {/* Centered return loop caption pill */}
          <g transform={`translate(${midX}, 196)`}>
            <rect
              x="-254"
              y="-15"
              width="508"
              height="30"
              rx="15"
              fill="#0c1519"
              stroke={loopColor}
              strokeOpacity="0.6"
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill={loopColor}
              fontSize="11.2"
              fontWeight="600"
              className="atom-loop-label"
            >
              ↻ Stage 6 → Stage 2 return: {circularity.shortStat}
            </text>
          </g>

          {/* 6 Interactive Stage Nodes */}
          {nodes.map((node) => {
            const active = node.stage.id === activeStageId;
            const shareText =
              node.sharePct !== null && node.topCountry
                ? `${shortCountryName(node.topCountry)} ${node.sharePct}%`
                : "See stage metric";
            const fillWidth =
              node.sharePct !== null
                ? Math.max(8, Math.min(118, (node.sharePct / 100) * 118))
                : 0;
            return (
              <g
                key={node.stage.id}
                className={`atom-stage-node${active ? " active" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`Stage ${node.stage.order}: ${node.stage.name}. ${shareText}. ${node.plants} verified facilities.`}
                onClick={() => onStage(node.stage.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onStage(node.stage.id);
                  }
                }}
              >
                {active && (
                  <rect
                    x={node.x - 3}
                    y={node.y - 3}
                    width={node.w + 6}
                    height={node.h + 6}
                    rx="14"
                    fill="none"
                    stroke={node.stage.accent}
                    strokeWidth="2"
                    strokeOpacity="0.65"
                  />
                )}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="11"
                  fill={active ? "#15262e" : "#0e191f"}
                  stroke={active ? node.stage.accent : "#2b4048"}
                  strokeWidth={active ? 1.7 : 1}
                />
                {/* Top stage accent stripe */}
                <rect
                  x={node.x + 1}
                  y={node.y + 1}
                  width={node.w - 2}
                  height="4"
                  rx="2"
                  fill={node.stage.accent}
                  opacity={active ? 1 : 0.72}
                />
                {/* Stage index + plant count */}
                <text
                  x={node.x + 10}
                  y={node.y + 22}
                  fill={node.stage.accent}
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="0.06em"
                >
                  STAGE {node.stage.order}
                </text>
                <text
                  x={node.x + node.w - 10}
                  y={node.y + 22}
                  textAnchor="end"
                  fill="#8da4aa"
                  fontSize="10"
                >
                  {node.plants} plants
                </text>

                {/* Stage short title (up to 2 crisp lines) */}
                <text
                  x={node.x + 10}
                  y={node.y + 44}
                  fill="#eef5f0"
                  fontSize="12.5"
                  fontWeight="600"
                >
                  {node.line1}
                </text>
                {node.line2 && (
                  <text
                    x={node.x + 10}
                    y={node.y + 60}
                    fill="#d7e4dc"
                    fontSize="12"
                    fontWeight="500"
                  >
                    {node.line2}
                  </text>
                )}

                {/* Verified concentration bar + country share */}
                <rect
                  x={node.x + 10}
                  y={node.y + 76}
                  width="118"
                  height="5"
                  rx="2.5"
                  fill="#1f3138"
                />
                {fillWidth > 0 && (
                  <rect
                    x={node.x + 10}
                    y={node.y + 76}
                    width={fillWidth}
                    height="5"
                    rx="2.5"
                    fill={node.stage.accent}
                  />
                )}
                <text
                  x={node.x + 10}
                  y={node.y + 98}
                  fill={node.sharePct !== null ? "#f3f8f4" : "#97adb3"}
                  fontSize="10.8"
                  fontWeight={node.sharePct !== null ? "600" : "400"}
                >
                  {shareText}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="atom-flow-foot">
        Select any stage node to sync Earth shading and facilities · Return arc
        displays verified Stage 6 recycling reality ({circularity.display})
      </p>
    </section>
  );
}
