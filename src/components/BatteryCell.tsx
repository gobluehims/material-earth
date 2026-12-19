import { useMemo } from "react";
import type { KeyboardEvent } from "react";
import * as k from "./iso/iso-kit";
import { Dots, FaceText, Line, Solid, Wire } from "./iso/draw";
import "./iso/iso.css";

const WIDTH = 520;
const HEIGHT = 304;
const PLATE: k.Plan = { x: -124, y: -64, w: 256, d: 128, r: 8 };

const P = k.fitProjection(
  [
    ...k.boxCorners(PLATE, -16, 62),
    [104, 16, 20],
    [-82, -2, 62],
    [50, -2, 62],
  ],
  WIDTH,
  HEIGHT,
  { pad: 22, headroom: 10, azimuth: 49, elevation: 31 },
);

const byDepth = (pts: k.Plane[]) =>
  [...pts].sort(
    (a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P),
  );

// Precompute static machined-bench geometry once at module load.
const BENCH = (() => {
  const feet = byDepth(k.corners(PLATE, 20)).map(([x, y]) => ({
    flange: k.cylinder(x, y, 7.2, -16, 2, P, 24),
    foot: k.cylinder(x, y, 5.4, -14, 4, P, 24),
  }));
  const rulerPlan: k.Plan = { x: -102, y: 48, w: 162, d: 7.5, r: 1 };
  const labelPlan: k.Plan = { x: -114, y: -56, w: 40, d: 14, r: 1.5 };
  const dialX = 100;
  const dialY = 18;
  const dialR = 22;
  return {
    halo: k.haloOf(PLATE, -16, 10, P),
    feet,
    slab: k.slabOf(PLATE, -10, 10, P, 8, 1.5),
    groove: k.planOutline(k.insetPlan(PLATE, 5), 0, P, 8),
    screwRings: k.corners(PLATE, 10).map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)),
    screwDots: k.pointsAt(
      k.corners(PLATE, 10).map(([x, y]) => [x, y, 0]),
      P,
    ),
    rulerSlab: k.slabOf(rulerPlan, 0, 0.7, P, 3),
    rulerTicks: k.topTicks(
      rulerPlan.x + 5,
      rulerPlan.x + rulerPlan.w - 5,
      4,
      5,
      rulerPlan.y + 0.6,
      0.7,
      [2.2, 4.1],
      P,
    ),
    labelSlab: k.slabOf(labelPlan, 0, 0.9, P, 4),
    labelInset: k.planOutline(k.insetPlan(labelPlan, 1.8), 0.9, P, 4),
    labelRules: [
      k.lineOnTop([-109, -51.5], [-84, -51.5], 0.9, P),
      k.lineOnTop([-109, -48.5], [-90, -48.5], 0.9, P),
      k.lineOnTop([-109, -45.5], [-96, -45.5], 0.9, P),
    ],
    labelDots: k.pointsAt(
      [
        [-111.5, -49, 0.9],
        [-76.5, -49, 0.9],
      ],
      P,
    ),
    // Cutaway cell cradle
    backWall: k.slabOf({ x: -86, y: -42, w: 146, d: 6.5, r: 1.5 }, 0, 42, P, 4, 0.6),
    backWallSeam: k.sideSeam({ x: -86, y: -42, w: 146, d: 6.5, r: 1.5 }, 22, P, 4),
    cradleBed: k.slabOf({ x: -86, y: -35.5, w: 146, d: 65, r: 2 }, 0, 6, P, 4, 0.5),
    leftClamp: k.slabOf({ x: -96, y: -42, w: 10, d: 76, r: 2 }, 0, 38, P, 4, 0.6),
    leftClampBolts: k.pointsAt(
      [
        [-91, -34, 38],
        [-91, 26, 38],
      ],
      P,
    ),
    rightClamp: k.slabOf({ x: 60, y: -42, w: 10, d: 76, r: 2 }, 0, 38, P, 4, 0.6),
    rightClampBolts: k.pointsAt(
      [
        [65, -34, 38],
        [65, 26, 38],
      ],
      P,
    ),
    frontRail: k.slabOf({ x: -86, y: 29.5, w: 146, d: 5, r: 1.2 }, 0, 12, P, 3, 0.5),
    frontRailSeam: k.sideSeam({ x: -86, y: 29.5, w: 146, d: 5, r: 1.2 }, 6, P, 3),
    // Collectors: Cu (left) & Al (right)
    cuFoil: k.slabOf({ x: -84, y: -33, w: 9, d: 60, r: 1.2 }, 6, 35, P, 3, 0.5),
    cuCollar: k.cylinder(-79.5, -3, 5.2, 41, 3, P, 24, 0.3),
    cuPost: k.cylinder(-79.5, -3, 3.2, 44, 13, P, 24, 0.3),
    cuKnurl: k.knurl(-79.5, -3, 5.2, 41, 44, 24, P, 0.3),
    cuLabelMatrix: k.topMatrix([-82.5, 18], 41.2, P, "x"),
    alFoil: k.slabOf({ x: 49, y: -33, w: 9, d: 60, r: 1.2 }, 6, 35, P, 3, 0.5),
    alCollar: k.cylinder(53.5, -3, 5.2, 41, 3, P, 24, 0.3),
    alPost: k.cylinder(53.5, -3, 3.2, 44, 13, P, 24, 0.3),
    alKnurl: k.knurl(53.5, -3, 5.2, 41, 44, 24, P, 0.3),
    alLabelMatrix: k.topMatrix([50.5, 18], 41.2, P, "x"),
    // Anode block (graphite)
    anodeBlock: k.slabOf({ x: -72, y: -32, w: 50, d: 58, r: 2 }, 6, 32, P, 4, 0.8),
    anodeSeam: k.sideSeam({ x: -72, y: -32, w: 50, d: 58, r: 2 }, 22, P, 4),
    anodeDots: k.dotGrid(-66, -24, 5, 5, 10, 38, P),
    // Separator membrane
    sepPlate: k.slabOf({ x: -19, y: -33, w: 8, d: 60, r: 1 }, 6, 36, P, 3, 0.4),
    sepSeam: k.sideSeam({ x: -19, y: -33, w: 8, d: 60, r: 1 }, 24, P, 3),
    sepTicks: k.sideTicks(-28, 22, 6, 3, -11, 39, [10, 18], P, "y"),
    // Cathode block (NMC811 / LFP)
    cathodeBlock: k.slabOf({ x: -8, y: -32, w: 54, d: 58, r: 2 }, 6, 32, P, 4, 0.8),
    cathodeSeam: k.sideSeam({ x: -8, y: -32, w: 54, d: 58, r: 2 }, 22, P, 4),
    cathodeDots: k.dotGrid(-1, -24, 5, 5, 10.5, 38, P),
    cathodeTextMatrix: k.topMatrix([5, 17], 38.2, P, "x"),
    // Electrolyte manifold & ion transport paths
    fillPortBase: k.cylinder(-15, 37, 6.2, 0, 7, P, 24, 0.4),
    fillPortCap: k.cylinder(-15, 37, 4.6, 7, 5, P, 24, 0.4),
    fillPortKnurl: k.knurl(-15, 37, 4.6, 7, 12, 22, P, 0.4),
    fillPortRing: k.ring(-15, 37, 2.2, 12, P, 16),
    ionFlows: [-16, -2, 12].map((y) => ({
      from: k.iso([24, y, 38.6], P),
      via: [k.iso([-15, y, 42.5], P)],
      to: k.iso([-52, y, 38.6], P),
    })),
    portWire: {
      from: k.iso([-15, 37, 12], P),
      via: [k.iso([-15, 29.5, 12], P)],
      to: k.iso([-15, 18, 38.5], P),
    },
    // Benchtop capacity dial gauge
    dialX,
    dialY,
    dialR,
    dialBase: k.cylinder(dialX, dialY, dialR, 0, 10, P, 56, 0.8),
    dialKnurl: k.knurl(dialX, dialY, dialR, 6.6, 10, 68, P, 0.3),
    dialBand: k.sideArc(dialX, dialY, dialR, 6.6, P, 32),
    dialBezel: k.ring(dialX, dialY, dialR - 2.3, 10, P, 56),
    dialTicks: k.radialTicks(
      dialX,
      dialY,
      dialR - 3.2,
      36,
      6,
      10,
      [1.6, 3.4],
      P,
      -Math.PI * 0.75,
      Math.PI * 1.5,
    ),
    dialHub: k.ring(dialX, dialY, 2.2, 10, P, 16),
    dialCrownStem: k.slabOf(
      { x: dialX + dialR - 1, y: dialY - 2, w: 4, d: 4, r: 0.8 },
      3,
      4,
      P,
      2,
    ),
    dialCrownKnob: k.cylinder(dialX + dialR + 4.5, dialY, 3, 2, 6, P, 16),
    dialLabelMatrix: k.topMatrix([dialX - 7, dialY + 9], 10.2, P, "x"),
    // Unobstructed interactive hit areas projected onto each assembly's visible face/post
    hitTargets: {
      collectors: [
        k.iso([-79.5, -3, 52], P),
        k.iso([53.5, -3, 52], P),
      ],
      anode: k.onTop(
        [
          [-70, -28],
          [-24, -28],
          [-24, 24],
          [-70, 24],
        ],
        38,
        P,
        true,
      ),
      separator: k.onTop(
        [
          [-20, -32],
          [-10, -32],
          [-10, 26],
          [-20, 26],
        ],
        42,
        P,
        true,
      ),
      cathode: k.onTop(
        [
          [-6, -28],
          [44, -28],
          [44, 24],
          [-6, 24],
        ],
        38,
        P,
        true,
      ),
      electrolyte: k.iso([-15, 37, 10], P),
    },
    liftTransform: k.translateAlong(P, [0, 0, 4.5]),
  };
})();

const componentLabel: Record<string, string> = {
  all: "Full cell bench",
  cathode: "Cathode (+)",
  anode: "Anode (−)",
  separator: "Separator",
  electrolyte: "Electrolyte pores",
  collectors: "Cu / Al collectors",
};

/**
 * Interactive Anatomy isometric planar cell test bench shared by both chemistries.
 * Geometry and thickness remain illustrative (no mass encoded); the benchtop dial
 * tracks the reader's selected reference battery capacity (1–200 kWh).
 */
export function BatteryCell({
  active,
  onSelect,
  capacity = 75,
}: {
  active: string;
  onSelect: (component: string) => void;
  capacity?: number;
}) {
  const needle = useMemo(() => {
    const share = Math.max(0, Math.min(1, (capacity - 1) / 199));
    const angle = -Math.PI * 0.75 + share * Math.PI * 1.5;
    const sx = Math.sin(angle);
    const sy = -Math.cos(angle);
    const { dialX, dialY, dialR } = BENCH;
    return k.lineOnTop(
      [dialX - sx * 4.5, dialY - sy * 4.5],
      [dialX + sx * (dialR - 5.2), dialY + sy * (dialR - 5.2)],
      10.3,
      P,
    );
  }, [capacity]);

  const partProps = (component: string, name: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": `Cell bench: inspect ${name}`,
    "aria-pressed": active === component,
    className: `iso-interactive cell-part ${active === component ? "selected" : ""}`,
    onClick: () => onSelect(component),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(component);
      }
    },
  });

  const lift = (id: string) =>
    active === id ? BENCH.liftTransform : undefined;

  return (
    <figure className="battery-cell iso">
      <div className="iso-card iso-card-hero">
        <div className="iso-corners" aria-hidden="true">
          <span className="iso-corner" data-corner="fig">
            Fig 01 · Planar cell bench
          </span>
          <span className="iso-corner" data-corner="title">
            {componentLabel[active] ?? "Inspect layer"}
          </span>
          <span className="iso-corner" data-corner="hint">
            Select any assembly
          </span>
          <span className="iso-corner" data-corner="readout">
            {capacity.toLocaleString("en-US", { maximumFractionDigits: 1 })} kWh
          </span>
        </div>
        <svg
          className="iso-svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-label="Interactive isometric planar battery cell test bench. Select collectors, anode, separator, cathode, or electrolyte."
        >
          {/* Base plate on feet */}
          <path className="iso-halo" d={BENCH.halo} />
          {BENCH.feet.map((foot, index) => (
            <g key={index}>
              <Solid paths={foot.flange} tone="lo" crease="faint" />
              <Solid paths={foot.foot} tone="mid" crease="faint" />
            </g>
          ))}
          <Solid paths={BENCH.slab} tone="mid" crease="lo" />
          <Line d={BENCH.groove} tone="faint" />
          {BENCH.screwRings.map((d, index) => (
            <Line key={index} d={d} tone="lo" />
          ))}
          <Dots points={BENCH.screwDots} size={0.65} tone="mid" />

          {/* Label plate & front ruler */}
          <Solid paths={BENCH.labelSlab} tone="lo" crease="none" />
          <Line d={BENCH.labelInset} tone="faint" />
          {BENCH.labelRules.map((d, index) => (
            <Line key={index} d={d} tone="lo" free />
          ))}
          <Dots points={BENCH.labelDots} size={0.45} tone="mid" />

          <Solid paths={BENCH.rulerSlab} tone="lo" crease="none" />
          <Line d={BENCH.rulerTicks.minor} tone="lo" />
          <Line d={BENCH.rulerTicks.major} tone="mid" />

          {/* Back wall, cradle bed & left clamp */}
          <Solid
            paths={BENCH.backWall}
            tone="mid"
            crease="faint"
            inner={<Line d={BENCH.backWallSeam} tone="faint" />}
          />
          <Solid paths={BENCH.cradleBed} tone="lo" crease="faint" />
          <Solid paths={BENCH.leftClamp} tone="mid" crease="faint" />
          <Dots points={BENCH.leftClampBolts} size={0.75} tone="hi" />

          {/* 1. Copper anode collector (left) */}
          <g pointerEvents="none">
            <Solid
              paths={BENCH.cuFoil}
              className="iso-copper"
              tone="hi"
              lit={active === "collectors"}
            />
            <Solid
              paths={BENCH.cuCollar}
              className="iso-copper"
              tone="mid"
              lit={active === "collectors"}
              inner={<Line d={BENCH.cuKnurl} tone="lo" />}
            />
            <Solid
              paths={BENCH.cuPost}
              className="iso-copper"
              tone="hi"
              lit={active === "collectors"}
            />
            <FaceText
              transform={BENCH.cuLabelMatrix}
              size={5.2}
              tone={active === "collectors" ? "hi" : "mid"}
            >
              Cu
            </FaceText>
          </g>

          {/* 2. Graphite Anode (−) */}
          <g pointerEvents="none" transform={lift("anode")}>
            <Solid
              paths={BENCH.anodeBlock}
              tone="hi"
              crease="lo"
              lit={active === "anode"}
              inner={<Line d={BENCH.anodeSeam} tone="faint" />}
            />
            <Dots
              points={BENCH.anodeDots}
              size={0.95}
              tone={active === "anode" ? "hi" : "mid"}
              pulse={active === "anode"}
            />
          </g>

          {/* 3. Microporous Separator */}
          <g pointerEvents="none" transform={lift("separator")}>
            <Solid
              paths={BENCH.sepPlate}
              className="iso-cool"
              tone="hi"
              lit={active === "separator"}
              inner={
                <>
                  <Line d={BENCH.sepSeam} tone="faint" />
                  <Line d={BENCH.sepTicks.minor} tone="lo" />
                  <Line d={BENCH.sepTicks.major} tone="mid" />
                </>
              }
            />
          </g>

          {/* 4. Active Cathode (+) */}
          <g pointerEvents="none" transform={lift("cathode")}>
            <Solid
              paths={BENCH.cathodeBlock}
              className="iso-sage"
              tone="hi"
              crease="lo"
              lit={active === "cathode"}
              inner={<Line d={BENCH.cathodeSeam} tone="faint" />}
            />
            <Dots
              points={BENCH.cathodeDots}
              size={0.95}
              tone={active === "cathode" ? "hi" : "mid"}
              pulse={active === "cathode"}
            />
            <FaceText
              transform={BENCH.cathodeTextMatrix}
              size={4.4}
              tone={active === "cathode" ? "hi" : "mid"}
            >
              CATHODE +
            </FaceText>
          </g>

          {/* 5. Aluminium cathode collector (right) */}
          <g pointerEvents="none">
            <Solid
              paths={BENCH.alFoil}
              tone="hi"
              lit={active === "collectors"}
            />
            <Solid
              paths={BENCH.alCollar}
              tone="mid"
              lit={active === "collectors"}
              inner={<Line d={BENCH.alKnurl} tone="lo" />}
            />
            <Solid
              paths={BENCH.alPost}
              tone="hi"
              lit={active === "collectors"}
            />
            <FaceText
              transform={BENCH.alLabelMatrix}
              size={5.2}
              tone={active === "collectors" ? "hi" : "mid"}
            >
              Al
            </FaceText>
          </g>

          {/* Right clamp & front viewing rail */}
          <Solid paths={BENCH.rightClamp} tone="mid" crease="faint" />
          <Dots points={BENCH.rightClampBolts} size={0.75} tone="hi" />
          <Solid
            paths={BENCH.frontRail}
            tone="mid"
            crease="faint"
            inner={<Line d={BENCH.frontRailSeam} tone="faint" />}
          />

          {/* 6. Electrolyte fill manifold & ion-transport pore paths */}
          <g pointerEvents="none">
            <Solid
              paths={BENCH.fillPortBase}
              className="iso-cool"
              tone="mid"
              lit={active === "electrolyte"}
            />
            <Solid
              paths={BENCH.fillPortCap}
              className="iso-cool"
              tone="hi"
              lit={active === "electrolyte"}
              inner={<Line d={BENCH.fillPortKnurl} tone="lo" />}
            />
            <Line
              d={BENCH.fillPortRing}
              tone={active === "electrolyte" ? "lit" : "blue"}
            />
            <Wire
              from={BENCH.portWire.from}
              via={BENCH.portWire.via}
              to={BENCH.portWire.to}
              tone={active === "electrolyte" ? "lit" : "blue"}
              size={1.2}
            />
            {BENCH.ionFlows.map((flow, index) => (
              <Wire
                key={index}
                from={flow.from}
                via={flow.via}
                to={flow.to}
                tone={active === "electrolyte" ? "lit" : "blue"}
                flow
                size={1.3}
              />
            ))}
          </g>

          {/* Live benchtop capacity dial gauge */}
          <g aria-hidden="true">
            <Solid paths={BENCH.dialCrownStem} tone="lo" crease="none" />
            <Solid paths={BENCH.dialCrownKnob} tone="mid" crease="faint" />
            <Solid
              paths={BENCH.dialBase}
              tone="hi"
              crease="lo"
              inner={
                <>
                  <Line d={BENCH.dialKnurl} tone="lo" />
                  <Line d={BENCH.dialBand} tone="faint" />
                </>
              }
            />
            <Line d={BENCH.dialBezel} tone="lo" />
            <Line d={BENCH.dialTicks.minor} tone="lo" />
            <Line d={BENCH.dialTicks.major} tone="mid" />
            <FaceText transform={BENCH.dialLabelMatrix} size={3.8} tone="mid">
              kWh
            </FaceText>
            <Line d={needle} tone="lit" free />
            <Line d={BENCH.dialHub} tone="hi" />
          </g>

          {/* Unobstructed interactive hit overlay (top of SVG stack) */}
          <g {...partProps("anode", "graphite anode")}>
            <path d={BENCH.hitTargets.anode} fill="transparent" />
          </g>
          <g {...partProps("cathode", "cathode active material")}>
            <path d={BENCH.hitTargets.cathode} fill="transparent" />
          </g>
          <g {...partProps("separator", "porous separator")}>
            <path d={BENCH.hitTargets.separator} fill="transparent" />
          </g>
          <g {...partProps("collectors", "copper current collector (Cu)")}>
            <circle
              cx={BENCH.hitTargets.collectors[0][0]}
              cy={BENCH.hitTargets.collectors[0][1]}
              r={18}
              fill="transparent"
            />
          </g>
          <g {...partProps("collectors", "aluminum current collector (Al)")}>
            <circle
              cx={BENCH.hitTargets.collectors[1][0]}
              cy={BENCH.hitTargets.collectors[1][1]}
              r={18}
              fill="transparent"
            />
          </g>
          <g {...partProps("electrolyte", "electrolyte in the pores")}>
            <circle
              cx={BENCH.hitTargets.electrolyte[0]}
              cy={BENCH.hitTargets.electrolyte[1]}
              r={18}
              fill="transparent"
            />
          </g>
        </svg>
      </div>
      <figcaption>
        Illustrative planar cell bench shared by both chemistries. Not to scale;
        the benchtop dial tracks your chosen reference capacity (1–200 kWh).
      </figcaption>
    </figure>
  );
}
