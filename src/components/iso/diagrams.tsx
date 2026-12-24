import type { KeyboardEvent, ReactNode } from "react";
import * as k from "./iso-kit";
import { Dots, FaceText, Line, Solid, Wire } from "./draw";

const W = 340;
const H = 224;
const BASE: k.Plan = { x: -82, y: -52, w: 164, d: 104, r: 7 };

const P = k.fitProjection(
  [...k.boxCorners(BASE, -13, 62), [0, 0, 68]],
  W,
  H,
  { pad: 14, headroom: 8, azimuth: 47, elevation: 31 },
);

const byDepth = (pts: k.Plane[]) =>
  [...pts].sort(
    (a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P),
  );

// Shared machined bench baseplate — every instrument sits on a real physical stand.
const STAND = (() => {
  const feet = byDepth(k.corners(BASE, 16)).map(([x, y]) => ({
    flange: k.cylinder(x, y, 5.4, -13, 1.6, P, 20),
    foot: k.cylinder(x, y, 4, -11.4, 3.4, P, 20),
  }));
  const ruler: k.Plan = { x: -58, y: 39, w: 116, d: 6.5, r: 0.8 };
  return {
    halo: k.haloOf(BASE, -13, 8, P),
    feet,
    slab: k.slabOf(BASE, -8, 8, P, 7, 1.2),
    groove: k.planOutline(k.insetPlan(BASE, 4.5), 0, P, 7),
    screwRings: k.corners(BASE, 9).map(([x, y]) => k.ring(x, y, 1.8, 0, P, 14)),
    screwDots: k.pointsAt(
      k.corners(BASE, 9).map(([x, y]) => [x, y, 0]),
      P,
    ),
    rulerSlab: k.slabOf(ruler, 0, 0.6, P, 2),
    rulerTicks: k.topTicks(
      ruler.x + 4,
      ruler.x + ruler.w - 4,
      4,
      5,
      ruler.y + 0.5,
      0.6,
      [1.8, 3.4],
      P,
    ),
    lift: k.translateAlong(P, [0, 0, 3.8]),
  };
})();

function BenchStand() {
  return (
    <g aria-hidden="true">
      <path className="iso-halo" d={STAND.halo} />
      {STAND.feet.map((foot, i) => (
        <g key={i}>
          <Solid paths={foot.flange} tone="lo" crease="faint" />
          <Solid paths={foot.foot} tone="mid" crease="faint" />
        </g>
      ))}
      <Solid paths={STAND.slab} tone="mid" crease="lo" />
      <Line d={STAND.groove} tone="faint" />
      {STAND.screwRings.map((d, i) => (
        <Line key={i} d={d} tone="lo" />
      ))}
      <Dots points={STAND.screwDots} size={0.55} tone="mid" />
      <Solid paths={STAND.rulerSlab} tone="lo" crease="none" />
      <Line d={STAND.rulerTicks.minor} tone="lo" />
      <Line d={STAND.rulerTicks.major} tone="mid" />
    </g>
  );
}

// 1. BATTERIES — Precision pouch/prismatic test fixture
const BAT = (() => ({
  backWall: k.slabOf({ x: -64, y: -36, w: 128, d: 6, r: 1.4 }, 0, 34, P, 3, 0.5),
  bed: k.slabOf({ x: -64, y: -30, w: 128, d: 56, r: 1.8 }, 0, 5, P, 3),
  cuPlate: k.slabOf({ x: -60, y: -27, w: 8, d: 50, r: 1 }, 5, 30, P, 3, 0.4),
  cuPost: k.cylinder(-56, -2, 3.4, 35, 11, P, 20, 0.3),
  cuKnurl: k.knurl(-56, -2, 3.4, 35, 39, 18, P, 0.3),
  anode: k.slabOf({ x: -50, y: -26, w: 38, d: 48, r: 1.8 }, 5, 28, P, 3, 0.6),
  anodeSeam: k.sideSeam({ x: -50, y: -26, w: 38, d: 48, r: 1.8 }, 19, P, 3),
  anodeDots: k.dotGrid(-44, -19, 4, 4, 9.5, 33, P),
  sep: k.slabOf({ x: -9, y: -27, w: 7, d: 50, r: 0.9 }, 5, 31, P, 2, 0.3),
  cathode: k.slabOf({ x: 1, y: -26, w: 41, d: 48, r: 1.8 }, 5, 28, P, 3, 0.6),
  cathodeSeam: k.sideSeam({ x: 1, y: -26, w: 41, d: 48, r: 1.8 }, 19, P, 3),
  cathodeDots: k.dotGrid(7, -19, 4, 4, 10, 33, P),
  alPlate: k.slabOf({ x: 44, y: -27, w: 8, d: 50, r: 1 }, 5, 30, P, 3, 0.4),
  alPost: k.cylinder(48, -2, 3.4, 35, 11, P, 20, 0.3),
  alKnurl: k.knurl(48, -2, 3.4, 35, 39, 18, P, 0.3),
  frontLip: k.slabOf({ x: -64, y: 26, w: 128, d: 4.5, r: 1 }, 0, 10, P, 2),
  portBase: k.cylinder(-5, 32, 4.8, 0, 7, P, 18, 0.3),
  portCap: k.cylinder(-5, 32, 3.6, 7, 4, P, 18, 0.3),
  portKnurl: k.knurl(-5, 32, 3.6, 7, 11, 16, P, 0.3),
  flows: [-12, 0, 12].map((y) => ({
    from: k.iso([24, y, 33.4], P),
    via: [k.iso([-5.5, y, 38], P)],
    to: k.iso([-34, y, 33.4], P),
  })),
}))();

// 2. ELECTRIC MOTORS — Cutaway stator-rotor bench dynamometer
const MOT = (() => {
  const cx = 0;
  const cy = -4;
  const statorOuter = k.cylinder(cx, cy, 42, 4, 30, P, 48, 0.8);
  const finRibs = [10, 16, 22, 28].map((z) => k.sideArc(cx, cy, 42, z, P, 28));
  const terminalBox = k.slabOf(
    { x: -56, y: -16, w: 16, d: 24, r: 2 },
    6,
    24,
    P,
    3,
    0.5,
  );
  const boxBolts = k.pointsAt(
    [
      [-53, -13, 30],
      [-43, -13, 30],
      [-53, 5, 30],
      [-43, 5, 30],
    ],
    P,
  );
  const statorRing = k.cylinder(cx, cy, 35, 34, 4, P, 44, 0.4);
  const statorBolts = k.pointsAt(
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return [cx + Math.cos(a) * 38.5, cy + Math.sin(a) * 38.5, 34] as k.Point3;
    }),
    P,
  );
  // 12 copper winding coil heads arranged around the bore
  const coils = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const wx = cx + Math.cos(a) * 27;
    const wy = cy + Math.sin(a) * 27;
    return {
      depth: k.depthOf([wx, wy, 36], P),
      solid: k.cylinder(wx, wy, 4.4, 30, 12, P, 14, 0.3),
      seam: k.sideArc(wx, wy, 4.4, 36, P, 10),
    };
  }).sort((a, b) => a.depth - b.depth);
  // Rotor core + poles + shaft + dial ticks
  const rotorCore = k.cylinder(cx, cy, 19, 28, 16, P, 36, 0.6);
  const poles = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const px = cx + Math.cos(a) * 14;
    const py = cy + Math.sin(a) * 14;
    return {
      depth: k.depthOf([px, py, 44], P),
      solid: k.cylinder(px, py, 3.8, 36, 10, P, 14, 0.3),
    };
  }).sort((a, b) => a.depth - b.depth);
  const shaft = k.cylinder(cx, cy, 6.2, 44, 15, P, 24, 0.4);
  const shaftKnurl = k.knurl(cx, cy, 6.2, 46, 56, 22, P, 0.3);
  const rotorTicks = k.radialTicks(cx, cy, 17.5, 24, 4, 44, [1.5, 3], P);
  return {
    cradleLeft: k.slabOf({ x: -48, y: -24, w: 12, d: 40, r: 2 }, 0, 10, P, 3),
    cradleRight: k.slabOf({ x: 36, y: -24, w: 12, d: 40, r: 2 }, 0, 10, P, 3),
    terminalBox,
    boxBolts,
    statorOuter,
    finRibs,
    statorRing,
    statorBolts,
    coils,
    rotorCore,
    poles,
    shaft,
    shaftKnurl,
    rotorTicks,
  };
})();

// 3. SEMICONDUCTORS — Vacuum wafer chuck & micro-die probe bench
const SEMI = (() => {
  const chuck = k.cylinder(0, -4, 48, 0, 9, P, 52, 0.8);
  const chuckKnurl = k.knurl(0, -4, 48, 4.5, 9, 56, P, 0.3);
  const chuckRing = k.ring(0, -4, 43, 9, P, 48);
  const substrate = k.slabOf(
    { x: -38, y: -32, w: 76, d: 56, r: 4 },
    9,
    10,
    P,
    5,
    0.7,
  );
  const subSeam = k.sideSeam({ x: -38, y: -32, w: 76, d: 56, r: 4 }, 14, P, 5);
  const activeDie = k.slabOf(
    { x: -29, y: -24, w: 58, d: 40, r: 2.5 },
    19,
    10,
    P,
    4,
    0.6,
  );
  const dieDots = k.dotGrid(-22, -17, 5, 4, 10, 29, P);
  const gateBridge = k.slabOf(
    { x: -20, y: -16, w: 40, d: 24, r: 1.8 },
    29,
    8,
    P,
    3,
    0.5,
  );
  const gateFins = [-10, -3, 4, 11].map((x) =>
    k.lineOnTop([x, -15], [x, 7], 37, P),
  );
  const pads = [
    k.slabOf({ x: -24, y: -12, w: 9, d: 18, r: 1 }, 37, 5, P, 2, 0.3),
    k.slabOf({ x: -4.5, y: -12, w: 9, d: 18, r: 1 }, 37, 5, P, 2, 0.3),
    k.slabOf({ x: 15, y: -12, w: 9, d: 18, r: 1 }, 37, 5, P, 2, 0.3),
  ];
  const probePostL = k.cylinder(-64, -22, 4.2, 0, 32, P, 18, 0.3);
  const probePostR = k.cylinder(64, 10, 4.2, 0, 32, P, 18, 0.3);
  const probeWireL = {
    from: k.iso([-64, -22, 32], P),
    via: [k.iso([-44, -14, 44], P)],
    to: k.iso([-19.5, -3, 42], P),
  };
  const probeWireR = {
    from: k.iso([64, 10, 32], P),
    via: [k.iso([42, 4, 44], P)],
    to: k.iso([19.5, -3, 42], P),
  };
  return {
    chuck,
    chuckKnurl,
    chuckRing,
    substrate,
    subSeam,
    activeDie,
    dieDots,
    gateBridge,
    gateFins,
    pads,
    probePostL,
    probePostR,
    probeWireL,
    probeWireR,
  };
})();

// 4. GAS TURBINES — Single-crystal turbine blade in metrology dovetail vise
const TURB = (() => {
  const viseBase = k.slabOf({ x: -46, y: -26, w: 92, d: 46, r: 3 }, 0, 10, P, 4, 0.6);
  const jawBack = k.slabOf({ x: -42, y: -24, w: 84, d: 11, r: 2 }, 10, 12, P, 3, 0.4);
  const jawFront = k.slabOf({ x: -42, y: 8, w: 84, d: 10, r: 2 }, 10, 12, P, 3, 0.4);
  const screwNeck = k.slabOf({ x: -6, y: 18, w: 12, d: 12, r: 1.5 }, 12, 7, P, 2);
  const screwKnob = k.cylinder(0, 32, 6, 11, 9, P, 20, 0.4);
  const screwKnurl = k.knurl(0, 32, 6, 11, 20, 22, P, 0.3);
  // Fir-tree stepped root + platform
  const rootStep1 = k.slabOf({ x: -24, y: -12, w: 48, d: 18, r: 2 }, 10, 7, P, 3);
  const rootStep2 = k.slabOf({ x: -28, y: -14, w: 56, d: 22, r: 2 }, 17, 7, P, 3);
  const platform = k.slabOf({ x: -34, y: -17, w: 68, d: 28, r: 3 }, 24, 6, P, 4, 0.6);
  // Sculpted cambered airfoil profile extruded cleanly upward
  const airfoilRing: k.Plane[] = [
    [-26, -6],
    [-16, -13],
    [0, -14],
    [16, -9],
    [28, -2],
    [24, 3],
    [10, 0],
    [-6, 1],
    [-20, 1],
  ];
  const airfoil = k.extrude(airfoilRing, 30, 34, P, { convex: false, bevel: 0.6 });
  const airfoilMidSeam = k.ringSeam(airfoilRing, 47, P);
  const coolingSlots = [-14, -4, 6, 16].map((x) =>
    k.segment([x, -12, 34], [x, -12, 60], P),
  );
  const tipVents = k.pointsAt(
    [
      [-16, -7, 64],
      [-6, -7.5, 64],
      [4, -6.5, 64],
      [14, -4, 64],
    ],
    P,
  );
  return {
    viseBase,
    jawBack,
    jawFront,
    screwNeck,
    screwKnob,
    screwKnurl,
    rootStep1,
    rootStep2,
    platform,
    airfoil,
    airfoilMidSeam,
    coolingSlots,
    tipVents,
  };
})();

// 5. AEROSPACE — Forged Ti-6Al-4V airframe rib & twin clevis lug on metrology plate
const AERO = (() => {
  const ribRing: k.Plane[] = [
    [-60, -24],
    [36, -24],
    [60, -8],
    [60, 10],
    [34, 24],
    [-60, 24],
  ];
  const flange = k.extrude(ribRing, 0, 12, P, { convex: true, bevel: 0.8 });
  const flangeSeam = k.ringSeam(ribRing, 6, P);
  const webRing: k.Plane[] = [
    [-52, -16],
    [28, -16],
    [46, -4],
    [46, 6],
    [28, 16],
    [-52, 16],
  ];
  const pocketOutline = k.onTop(webRing, 12, P, true);
  const boss1 = k.cylinder(-32, 0, 12, 12, 10, P, 28, 0.5);
  const bore1 = k.ring(-32, 0, 6.2, 22, P, 24);
  const boss2 = k.cylinder(4, 0, 12, 12, 10, P, 28, 0.5);
  const bore2 = k.ring(4, 0, 6.2, 22, P, 24);
  // Twin clevis ears on right nose
  const earBack = k.slabOf({ x: 32, y: -15, w: 22, d: 8, r: 3 }, 12, 24, P, 4, 0.5);
  const earFront = k.slabOf({ x: 32, y: 7, w: 22, d: 8, r: 3 }, 12, 24, P, 4, 0.5);
  const pin = k.cylinder(44, 0, 4.6, 22, 18, P, 20, 0.4);
  const bolts = k.pointsAt(
    [
      [-52, -17, 12],
      [-52, 17, 12],
      [-14, -17, 12],
      [-14, 17, 12],
      [22, -17, 12],
      [22, 17, 12],
    ],
    P,
  );
  return {
    flange,
    flangeSeam,
    pocketOutline,
    boss1,
    bore1,
    boss2,
    bore2,
    earBack,
    earFront,
    pin,
    bolts,
  };
})();

// 6. OPTICS — Dovetail optical rail (IR lenses) & Fibre splice bench
const OPT_IR = (() => {
  const rail = k.slabOf({ x: -66, y: -11, w: 132, d: 22, r: 2 }, 0, 9, P, 3, 0.6);
  const railGroove = k.lineOnTop([-62, 0], [62, 0], 9, P);
  const mounts = [-40, 0, 40].map((x) => ({
    block: k.slabOf({ x: x - 8, y: -15, w: 16, d: 30, r: 2 }, 9, 10, P, 3, 0.4),
    thumb: k.cylinder(x, 19, 3.8, 10, 7, P, 16, 0.3),
    knurl: k.knurl(x, 19, 3.8, 10, 17, 14, P, 0.3),
    ringBody: k.slabOf({ x: x - 4.5, y: -16, w: 9, d: 32, r: 3.5 }, 19, 28, P, 4, 0.5),
    lensAperture: k.sideRing([x + 4.5, 0, 33], 10.5, "x", P, 24),
    lensInner: k.sideRing([x + 4.5, 0, 33], 7.2, "x", P, 20),
  }));
  const beam = {
    from: k.iso([-66, 0, 33], P),
    to: k.iso([66, 0, 33], P),
  };
  return { rail, railGroove, mounts, beam };
})();

const OPT_FIBER = (() => {
  const chuckL = k.slabOf({ x: -62, y: -22, w: 38, d: 44, r: 3 }, 0, 22, P, 4, 0.6);
  const chuckR = k.slabOf({ x: 24, y: -22, w: 38, d: 44, r: 3 }, 0, 22, P, 4, 0.6);
  const microL = k.cylinder(-68, 0, 6, 8, 10, P, 20, 0.4);
  const microLKnurl = k.knurl(-68, 0, 6, 8, 18, 18, P, 0.3);
  const microR = k.cylinder(68, 0, 6, 8, 10, P, 20, 0.4);
  const microRKnurl = k.knurl(68, 0, 6, 8, 18, 18, P, 0.3);
  const ferruleL = k.slabOf({ x: -30, y: -6, w: 22, d: 12, r: 2 }, 22, 8, P, 3, 0.4);
  const ferruleR = k.slabOf({ x: 8, y: -6, w: 22, d: 12, r: 2 }, 22, 8, P, 3, 0.4);
  const spliceTube = k.slabOf({ x: -12, y: -4, w: 24, d: 8, r: 3 }, 23, 6, P, 3, 0.4);
  const coreBeam = {
    from: k.iso([-56, 0, 26], P),
    to: k.iso([56, 0, 26], P),
  };
  const bolts = k.pointsAt(
    [
      [-55, -16, 22],
      [-55, 16, 22],
      [55, -16, 22],
      [55, 16, 22],
    ],
    P,
  );
  return {
    chuckL,
    chuckR,
    microL,
    microLKnurl,
    microR,
    microRKnurl,
    ferruleL,
    ferruleR,
    spliceTube,
    coreBeam,
    bolts,
  };
})();

// 7. HYDROGEN — Clamped PEM electrolyser cell stack on a test stand
const PEM = (() => {
  const endL = k.slabOf({ x: -56, y: -30, w: 12, d: 60, r: 2.5 }, 0, 44, P, 4, 0.6);
  const anodePlate = k.slabOf({ x: -36, y: -27, w: 22, d: 54, r: 2 }, 2, 40, P, 3, 0.6);
  const anodeSeam = k.sideSeam({ x: -36, y: -27, w: 22, d: 54, r: 2 }, 22, P, 3);
  const anodeDots = k.dotGrid(-32, -20, 3, 4, 10, 42, P);
  const membrane = k.slabOf({ x: -11, y: -28, w: 7, d: 56, r: 1 }, 2, 42, P, 2, 0.3);
  const cathodePlate = k.slabOf({ x: -1, y: -27, w: 22, d: 54, r: 2 }, 2, 40, P, 3, 0.6);
  const cathodeSeam = k.sideSeam({ x: -1, y: -27, w: 22, d: 54, r: 2 }, 22, P, 3);
  const cathodeDots = k.dotGrid(3, -20, 3, 4, 10, 42, P);
  const endR = k.slabOf({ x: 29, y: -30, w: 12, d: 60, r: 2.5 }, 0, 44, P, 4, 0.6);
  const rods = [
    k.segment([-62, -25, 38], [47, -25, 38], P),
    k.segment([-62, 25, 38], [47, 25, 38], P),
    k.segment([-62, 25, 10], [47, 25, 10], P),
  ];
  const springTop = k.coil(41, 50, [25, 38], 2.8, 4, "x", P, 12);
  const gauge = k.cylinder(60, 0, 13, 0, 9, P, 32, 0.6);
  const gaugeTicks = k.radialTicks(60, 0, 10.5, 20, 5, 9, [1.4, 2.6], P);
  const gaugeNeedle = k.lineOnTop([60, 0], [66, -5], 9.2, P);
  const o2Port = k.cylinder(-25, -12, 3.8, 42, 9, P, 16, 0.3);
  const h2Port = k.cylinder(10, 12, 3.8, 42, 9, P, 16, 0.3);
  const hitAnode = k.onTop(
    [
      [-36, -27],
      [-14, -27],
      [-14, 27],
      [-36, 27],
    ],
    44,
    P,
    true,
  );
  const hitCathode = k.onTop(
    [
      [-1, -27],
      [21, -27],
      [21, 27],
      [-1, 27],
    ],
    44,
    P,
    true,
  );
  const hitHardware = k.iso([60, 0, 9], P);
  return {
    endL,
    anodePlate,
    anodeSeam,
    anodeDots,
    membrane,
    cathodePlate,
    cathodeSeam,
    cathodeDots,
    endR,
    rods,
    springTop,
    gauge,
    gaugeTicks,
    gaugeNeedle,
    o2Port,
    h2Port,
    hitAnode,
    hitCathode,
    hitHardware,
  };
})();

// 8. SUPERCONDUCTING MAGNETS — Cryostat cutaway & multifilament coil
const MAG = (() => {
  const cradleBack = k.slabOf({ x: -58, y: -32, w: 116, d: 10, r: 2 }, 0, 14, P, 3);
  const cradleFront = k.slabOf({ x: -58, y: 22, w: 116, d: 10, r: 2 }, 0, 14, P, 3);
  const cryoOuter = k.cylinder(0, 0, 42, 6, 26, P, 48, 0.8);
  const cryoSeam = k.sideArc(0, 0, 42, 19, P, 28);
  const flangeBolts = k.pointsAt(
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.cos(a) * 37.5, Math.sin(a) * 37.5, 32] as k.Point3;
    }),
    P,
  );
  const heManifold = k.cylinder(-52, -16, 7.5, 0, 38, P, 24, 0.5);
  const heCap = k.cylinder(-52, -16, 5.5, 38, 6, P, 20, 0.3);
  const heKnurl = k.knurl(-52, -16, 5.5, 38, 44, 18, P, 0.3);
  const heFeed = {
    from: k.iso([-52, -16, 44], P),
    via: [k.iso([-38, -16, 48], P)],
    to: k.iso([-28, -10, 32], P),
  };
  // Multi-turn superconducting coil pack inside cryostat
  const coilOuter = k.cylinder(0, 0, 31, 18, 22, P, 40, 0.6);
  const coilTurns = [22, 26, 30, 34, 38].map((z) => k.sideArc(0, 0, 31, z, P, 24));
  const coilTopRing = k.ring(0, 0, 25, 40, P, 36);
  const bore = k.cylinder(0, 0, 15, 22, 21, P, 32, 0.4);
  const boreInner = k.ring(0, 0, 10.5, 43, P, 28);
  return {
    cradleBack,
    cradleFront,
    cryoOuter,
    cryoSeam,
    flangeBolts,
    heManifold,
    heCap,
    heKnurl,
    heFeed,
    coilOuter,
    coilTurns,
    coilTopRing,
    bore,
    boreInner,
  };
})();

// 9. ATOMIC CLOCKS — NIST-style Rb-87 optical microwave physics package
const CLK = (() => {
  const shieldBack = k.slabOf({ x: -56, y: -32, w: 112, d: 10, r: 2 }, 0, 40, P, 3, 0.5);
  const laserBarrel = k.slabOf({ x: -64, y: -12, w: 28, d: 24, r: 3 }, 6, 24, P, 4, 0.6);
  const focusRing = k.cylinder(-38, 0, 7, 14, 16, P, 20, 0.3);
  const focusKnurl = k.knurl(-38, 0, 7, 14, 30, 18, P, 0.3);
  const cavity = k.cylinder(2, 0, 26, 4, 32, P, 40, 0.7);
  const cavitySeam = k.sideArc(2, 0, 26, 20, P, 24);
  const vaporCell = k.cylinder(2, 0, 15, 16, 26, P, 32, 0.5);
  const vaporRing = k.ring(2, 0, 11, 42, P, 28);
  const atoms = k.pointsAt(
    [
      [-3, -4, 42],
      [5, -3, 42],
      [1, 4, 42],
      [7, 3, 42],
      [-4, 4, 42],
    ],
    P,
  );
  const detector = k.slabOf({ x: 38, y: -12, w: 24, d: 24, r: 3 }, 6, 24, P, 4, 0.6);
  const rfPost = k.cylinder(2, 31, 4.2, 0, 18, P, 18, 0.3);
  const rfWire = {
    from: k.iso([2, 31, 18], P),
    via: [k.iso([2, 26, 22], P)],
    to: k.iso([2, 16, 28], P),
  };
  const probeBeam = {
    from: k.iso([-36, 0, 28], P),
    to: k.iso([38, 0, 28], P),
  };
  return {
    shieldBack,
    laserBarrel,
    focusRing,
    focusKnurl,
    cavity,
    cavitySeam,
    vaporCell,
    vaporRing,
    atoms,
    detector,
    rfPost,
    rfWire,
    probeBeam,
  };
})();

export type PartBinder = (id: string) => {
  role: "button";
  tabIndex: number;
  "aria-label": string;
  "aria-pressed": boolean;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  className: string;
};

export function renderAnatomyInstrument({
  family,
  variant,
  ids,
  active,
  bind,
}: {
  family: string;
  variant: string;
  ids: string[];
  active: string;
  bind: PartBinder;
}): ReactNode {
  const first = ids[0] ?? "";
  const has = (id: string) => (ids.includes(id) ? id : first);
  const lift = (id: string) => (active === id ? STAND.lift : undefined);

  if (family === "batteries") {
    return (
      <>
        <BenchStand />
        <Solid paths={BAT.backWall} tone="mid" crease="faint" />
        <Solid paths={BAT.bed} tone="lo" crease="none" />
        <g {...bind("collectors")}>
          <Solid
            paths={BAT.cuPlate}
            className="iso-copper"
            tone="hi"
            lit={active === "collectors"}
          />
          <Solid
            paths={BAT.cuPost}
            className="iso-copper"
            tone="hi"
            lit={active === "collectors"}
            inner={<Line d={BAT.cuKnurl} tone="lo" />}
          />
        </g>
        <g {...bind("anode")} transform={lift("anode")}>
          <Solid
            paths={BAT.anode}
            tone="hi"
            crease="lo"
            lit={active === "anode"}
            inner={<Line d={BAT.anodeSeam} tone="faint" />}
          />
          <Dots
            points={BAT.anodeDots}
            size={0.85}
            tone={active === "anode" ? "hi" : "mid"}
            pulse={active === "anode"}
          />
        </g>
        <g {...bind("separator")} transform={lift("separator")}>
          <Solid
            paths={BAT.sep}
            className="iso-cool"
            tone="hi"
            lit={active === "separator"}
          />
        </g>
        <g {...bind("cathode")} transform={lift("cathode")}>
          <Solid
            paths={BAT.cathode}
            className="iso-sage"
            tone="hi"
            crease="lo"
            lit={active === "cathode"}
            inner={<Line d={BAT.cathodeSeam} tone="faint" />}
          />
          <Dots
            points={BAT.cathodeDots}
            size={0.85}
            tone={active === "cathode" ? "hi" : "mid"}
            pulse={active === "cathode"}
          />
        </g>
        <g {...bind("collectors")}>
          <Solid
            paths={BAT.alPlate}
            tone="hi"
            lit={active === "collectors"}
          />
          <Solid
            paths={BAT.alPost}
            tone="hi"
            lit={active === "collectors"}
            inner={<Line d={BAT.alKnurl} tone="lo" />}
          />
        </g>
        <Solid paths={BAT.frontLip} tone="mid" crease="faint" />
        <g {...bind("electrolyte")}>
          <Solid
            paths={BAT.portBase}
            className="iso-cool"
            tone="mid"
            lit={active === "electrolyte"}
          />
          <Solid
            paths={BAT.portCap}
            className="iso-cool"
            tone="hi"
            lit={active === "electrolyte"}
            inner={<Line d={BAT.portKnurl} tone="lo" />}
          />
          {BAT.flows.map((flow, i) => (
            <Wire
              key={i}
              from={flow.from}
              via={flow.via}
              to={flow.to}
              tone={active === "electrolyte" ? "lit" : "blue"}
              flow
              size={1.1}
            />
          ))}
        </g>
      </>
    );
  }

  if (family === "motors") {
    return (
      <>
        <BenchStand />
        <g {...bind("structure")}>
          <Solid paths={MOT.cradleLeft} tone="lo" lit={active === "structure"} />
          <Solid paths={MOT.terminalBox} tone="mid" lit={active === "structure"} />
          <Dots points={MOT.boxBolts} size={0.6} tone="mid" />
          <Solid
            paths={MOT.statorOuter}
            tone="hi"
            crease="lo"
            lit={active === "structure"}
            inner={
              <>
                {MOT.finRibs.map((d, i) => (
                  <Line key={i} d={d} tone="faint" />
                ))}
              </>
            }
          />
          <Solid paths={MOT.cradleRight} tone="lo" lit={active === "structure"} />
          <Solid paths={MOT.statorRing} tone="mid" lit={active === "structure"} />
          <Dots points={MOT.statorBolts} size={0.6} tone="hi" />
        </g>
        <g {...bind("windings")}>
          {MOT.coils.map((coil, i) => (
            <Solid
              key={i}
              paths={coil.solid}
              className="iso-copper"
              tone="hi"
              lit={active === "windings"}
              inner={<Line d={coil.seam} tone="faint" />}
            />
          ))}
        </g>
        <g {...bind("rotor")} transform={lift("rotor")}>
          <Solid paths={MOT.rotorCore} tone="hi" crease="lo" lit={active === "rotor"} />
          {MOT.poles.map((pole, i) => (
            <Solid
              key={i}
              paths={pole.solid}
              className={variant === "induction" ? "iso-copper" : "iso-sage"}
              tone="hi"
              lit={active === "rotor"}
            />
          ))}
          <Line d={MOT.rotorTicks.minor} tone="lo" />
          <Line d={MOT.rotorTicks.major} tone="mid" />
          <Solid
            paths={MOT.shaft}
            tone="hi"
            lit={active === "rotor"}
            inner={<Line d={MOT.shaftKnurl} tone="lo" />}
          />
        </g>
      </>
    );
  }

  if (family === "semiconductors") {
    const subId = has("substrate");
    const dieId = first;
    const gateId = has("gate");
    const wireId = has("interconnect");
    return (
      <>
        <BenchStand />
        <Solid
          paths={SEMI.chuck}
          tone="lo"
          crease="faint"
          inner={<Line d={SEMI.chuckKnurl} tone="faint" />}
        />
        <Line d={SEMI.chuckRing} tone="lo" />
        <Solid paths={SEMI.probePostL} tone="mid" />
        <g {...bind(subId)} transform={lift(subId)}>
          <Solid
            paths={SEMI.substrate}
            className="iso-cool"
            tone="hi"
            lit={active === subId}
            inner={<Line d={SEMI.subSeam} tone="faint" />}
          />
        </g>
        <g {...bind(dieId)} transform={lift(dieId)}>
          <Solid
            paths={SEMI.activeDie}
            className="iso-sage"
            tone="hi"
            crease="lo"
            lit={active === dieId}
          />
          <Dots
            points={SEMI.dieDots}
            size={0.75}
            tone={active === dieId ? "hi" : "mid"}
            pulse={active === dieId}
          />
        </g>
        <g {...bind(gateId)} transform={lift(gateId)}>
          <Solid paths={SEMI.gateBridge} tone="hi" lit={active === gateId} />
          {SEMI.gateFins.map((d, i) => (
            <Line key={i} d={d} tone={active === gateId ? "lit" : "mid"} />
          ))}
        </g>
        <g {...bind(wireId)} transform={lift(wireId)}>
          {SEMI.pads.map((pad, i) => (
            <Solid
              key={i}
              paths={pad}
              className="iso-copper"
              tone="hi"
              lit={active === wireId}
            />
          ))}
        </g>
        <Solid paths={SEMI.probePostR} tone="mid" />
        <Wire
          from={SEMI.probeWireL.from}
          via={SEMI.probeWireL.via}
          to={SEMI.probeWireL.to}
          tone={active === wireId ? "lit" : "mid"}
          size={1}
        />
        <Wire
          from={SEMI.probeWireR.from}
          via={SEMI.probeWireR.via}
          to={SEMI.probeWireR.to}
          tone={active === wireId ? "lit" : "mid"}
          size={1}
        />
      </>
    );
  }

  if (family === "turbines") {
    const rootId = has("root");
    return (
      <>
        <BenchStand />
        <Solid paths={TURB.viseBase} tone="lo" crease="faint" />
        <Solid paths={TURB.jawBack} tone="mid" crease="faint" />
        <g {...bind(rootId)}>
          <Solid paths={TURB.rootStep1} tone="hi" lit={active === rootId} />
          <Solid paths={TURB.rootStep2} tone="hi" lit={active === rootId} />
          <Solid paths={TURB.platform} tone="hi" crease="lo" lit={active === rootId} />
        </g>
        <g {...bind("airfoil")} transform={lift("airfoil")}>
          <Solid
            paths={TURB.airfoil}
            className="iso-sage"
            tone="hi"
            crease="lo"
            lit={active === "airfoil"}
            inner={
              <>
                <Line d={TURB.airfoilMidSeam} tone="faint" />
                {TURB.coolingSlots.map((d, i) => (
                  <Line key={i} d={d} tone="lo" />
                ))}
              </>
            }
          />
          <Dots
            points={TURB.tipVents}
            size={0.85}
            tone={active === "airfoil" ? "hi" : "mid"}
          />
        </g>
        <Solid paths={TURB.jawFront} tone="mid" crease="faint" />
        <Solid paths={TURB.screwNeck} tone="lo" />
        <Solid
          paths={TURB.screwKnob}
          tone="mid"
          inner={<Line d={TURB.screwKnurl} tone="lo" />}
        />
      </>
    );
  }

  if (family === "aerospace") {
    return (
      <>
        <BenchStand />
        <g {...bind(first)}>
          <Solid
            paths={AERO.flange}
            tone="hi"
            crease="lo"
            lit={active === first}
            inner={<Line d={AERO.flangeSeam} tone="faint" />}
          />
          <Line d={AERO.pocketOutline} tone="mid" />
          <Dots points={AERO.bolts} size={0.7} tone="hi" />
          <Solid paths={AERO.boss1} className="iso-sage" tone="hi" lit={active === first} />
          <Line d={AERO.bore1} tone="hi" />
          <Solid paths={AERO.boss2} className="iso-sage" tone="hi" lit={active === first} />
          <Line d={AERO.bore2} tone="hi" />
          <Solid paths={AERO.earBack} tone="hi" lit={active === first} />
          <Solid paths={AERO.pin} className="iso-copper" tone="hi" lit={active === first} />
          <Solid paths={AERO.earFront} tone="hi" lit={active === first} />
        </g>
      </>
    );
  }

  if (family === "optics") {
    if (variant === "fiber") {
      return (
        <>
          <BenchStand />
          <g {...bind(first)}>
            <Solid
              paths={OPT_FIBER.microL}
              tone="mid"
              inner={<Line d={OPT_FIBER.microLKnurl} tone="lo" />}
            />
            <Solid paths={OPT_FIBER.chuckL} tone="mid" crease="lo" lit={active === first} />
            <Solid paths={OPT_FIBER.ferruleL} tone="hi" lit={active === first} />
            <Solid
              paths={OPT_FIBER.spliceTube}
              className="iso-cool"
              tone="hi"
              lit={active === first}
            />
            <Wire
              from={OPT_FIBER.coreBeam.from}
              to={OPT_FIBER.coreBeam.to}
              tone="lit"
              flow
              size={1.4}
            />
            <Solid paths={OPT_FIBER.ferruleR} tone="hi" lit={active === first} />
            <Solid paths={OPT_FIBER.chuckR} tone="mid" crease="lo" lit={active === first} />
            <Solid
              paths={OPT_FIBER.microR}
              tone="mid"
              inner={<Line d={OPT_FIBER.microRKnurl} tone="lo" />}
            />
            <Dots points={OPT_FIBER.bolts} size={0.7} tone="hi" />
          </g>
        </>
      );
    }
    return (
      <>
        <BenchStand />
        <Solid paths={OPT_IR.rail} tone="mid" crease="lo" />
        <Line d={OPT_IR.railGroove} tone="faint" />
        <g {...bind(first)}>
          <Wire
            from={OPT_IR.beam.from}
            to={OPT_IR.beam.to}
            tone="red"
            flow
            size={1.3}
          />
          {OPT_IR.mounts.map((m, i) => (
            <g key={i}>
              <Solid paths={m.block} tone="mid" lit={active === first} />
              <Solid
                paths={m.ringBody}
                className={i === 1 ? "iso-cool" : "iso-sage"}
                tone="hi"
                lit={active === first}
                inner={
                  <>
                    <Line d={m.lensAperture} tone="hi" />
                    <Line d={m.lensInner} tone="mid" />
                  </>
                }
              />
              <Solid
                paths={m.thumb}
                tone="mid"
                inner={<Line d={m.knurl} tone="lo" />}
              />
            </g>
          ))}
        </g>
      </>
    );
  }

  if (family === "hydrogen") {
    return (
      <>
        <BenchStand />
        <g pointerEvents="none">
          <Solid paths={PEM.endL} tone="mid" crease="lo" lit={active === "hardware"} />
        </g>
        <g pointerEvents="none" transform={lift("anode")}>
          <Solid
            paths={PEM.anodePlate}
            className="iso-sage"
            tone="hi"
            crease="lo"
            lit={active === "anode"}
            inner={<Line d={PEM.anodeSeam} tone="faint" />}
          />
          <Dots
            points={PEM.anodeDots}
            size={0.8}
            tone={active === "anode" ? "hi" : "mid"}
            pulse={active === "anode"}
          />
          <Solid paths={PEM.o2Port} className="iso-sage" tone="hi" lit={active === "anode"} />
        </g>
        <Solid paths={PEM.membrane} className="iso-cool" tone="mid" />
        <g pointerEvents="none" transform={lift("cathode")}>
          <Solid
            paths={PEM.cathodePlate}
            className="iso-copper"
            tone="hi"
            crease="lo"
            lit={active === "cathode"}
            inner={<Line d={PEM.cathodeSeam} tone="faint" />}
          />
          <Dots
            points={PEM.cathodeDots}
            size={0.8}
            tone={active === "cathode" ? "hi" : "mid"}
            pulse={active === "cathode"}
          />
          <Solid paths={PEM.h2Port} className="iso-copper" tone="hi" lit={active === "cathode"} />
        </g>
        <g pointerEvents="none">
          <Solid paths={PEM.endR} tone="mid" crease="lo" lit={active === "hardware"} />
          {PEM.rods.map((d, i) => (
            <Line key={i} d={d} tone={active === "hardware" ? "lit" : "mid"} />
          ))}
          <Line d={PEM.springTop.back} tone="lo" />
          <Line d={PEM.springTop.front} tone="hi" />
          <Solid paths={PEM.gauge} tone="hi" lit={active === "hardware"} />
          <Line d={PEM.gaugeTicks.minor} tone="lo" />
          <Line d={PEM.gaugeTicks.major} tone="mid" />
          <Line d={PEM.gaugeNeedle} tone="lit" free />
        </g>
        <g {...bind("anode")}>
          <path d={PEM.hitAnode} fill="transparent" />
        </g>
        <g {...bind("cathode")}>
          <path d={PEM.hitCathode} fill="transparent" />
        </g>
        <g {...bind("hardware")}>
          <circle
            cx={PEM.hitHardware[0]}
            cy={PEM.hitHardware[1]}
            r={22}
            fill="transparent"
          />
        </g>
      </>
    );
  }

  if (family === "magnets") {
    return (
      <>
        <BenchStand />
        <g {...bind("cooling")}>
          <Solid paths={MAG.cradleBack} tone="lo" lit={active === "cooling"} />
          <Solid paths={MAG.heManifold} className="iso-cool" tone="mid" lit={active === "cooling"} />
          <Solid
            paths={MAG.heCap}
            className="iso-cool"
            tone="hi"
            lit={active === "cooling"}
            inner={<Line d={MAG.heKnurl} tone="lo" />}
          />
          <Solid
            paths={MAG.cryoOuter}
            className="iso-cool"
            tone="hi"
            crease="lo"
            lit={active === "cooling"}
            inner={<Line d={MAG.cryoSeam} tone="faint" />}
          />
          <Dots points={MAG.flangeBolts} size={0.65} tone="hi" />
          <Solid paths={MAG.cradleFront} tone="lo" lit={active === "cooling"} />
        </g>
        <g {...bind("coil")} transform={lift("coil")}>
          <Solid
            paths={MAG.coilOuter}
            className="iso-copper"
            tone="hi"
            crease="lo"
            lit={active === "coil"}
            inner={
              <>
                {MAG.coilTurns.map((d, i) => (
                  <Line key={i} d={d} tone="faint" />
                ))}
              </>
            }
          />
          <Line d={MAG.coilTopRing} tone="hi" />
          <Solid paths={MAG.bore} tone="mid" lit={active === "coil"} />
          <Line d={MAG.boreInner} tone="hi" />
        </g>
        <Wire
          from={MAG.heFeed.from}
          via={MAG.heFeed.via}
          to={MAG.heFeed.to}
          tone={active === "cooling" ? "lit" : "blue"}
          flow
          size={1.2}
        />
      </>
    );
  }

  // 10. AI DATA CENTERS & GRID POWER — AI substrate + GOES transformer rack bench
  if (family === "ai-datacenters") {
    const primaryId = ids[0] ?? "substrates";
    const secondaryId = ids[1] ?? primaryId;
    const rackLeft = k.slabOf({ x: -62, y: -32, w: 54, d: 58, r: 2.2 }, 0, 38, P, 3, 0.6);
    const rackSeam1 = k.sideSeam({ x: -62, y: -32, w: 54, d: 58, r: 2.2 }, 12, P, 3);
    const rackSeam2 = k.sideSeam({ x: -62, y: -32, w: 54, d: 58, r: 2.2 }, 25, P, 3);
    const gpuDie = k.slabOf({ x: -51, y: -20, w: 32, d: 34, r: 1.6 }, 38, 6, P, 3, 0.5);
    const gpuDots = k.dotGrid(-45, -14, 3, 3, 10, 44, P);
    const xfmrCore = k.slabOf({ x: 6, y: -28, w: 54, d: 50, r: 2.4 }, 0, 32, P, 3, 0.6);
    const coilA = k.cylinder(22, -3, 10, 32, 14, P, 24, 0.4);
    const coilB = k.cylinder(44, -3, 10, 32, 14, P, 24, 0.4);
    const busWire = {
      from: k.iso([-8, -3, 34], P),
      via: [k.iso([0, -3, 42], P)],
      to: k.iso([16, -3, 42], P),
    };
    return (
      <>
        <BenchStand />
        <g {...bind(primaryId)} transform={lift(primaryId)}>
          <Solid
            paths={rackLeft}
            tone="mid"
            crease="lo"
            lit={active === primaryId}
            inner={
              <>
                <Line d={rackSeam1} tone="faint" />
                <Line d={rackSeam2} tone="faint" />
              </>
            }
          />
          <Solid
            paths={gpuDie}
            className="iso-cool"
            tone="hi"
            crease="lo"
            lit={active === primaryId}
          />
          <Dots points={gpuDots} size={0.85} tone="hi" />
          <FaceText
            transform={k.topMatrix([-52, 20], 38.4, P, "x")}
            size={4.1}
            tone="hi"
          >
            ABF/HPQ
          </FaceText>
        </g>
        <g {...bind(secondaryId)} transform={lift(secondaryId)}>
          <Solid
            paths={xfmrCore}
            tone="lo"
            crease="lo"
            lit={active === secondaryId}
          />
          <Solid
            paths={coilA}
            className="iso-copper"
            tone="hi"
            lit={active === secondaryId}
          />
          <Solid
            paths={coilB}
            className="iso-copper"
            tone="hi"
            lit={active === secondaryId}
          />
          <FaceText
            transform={k.topMatrix([12, 16], 32.4, P, "x")}
            size={4.1}
            tone="hi"
          >
            GOES/HV
          </FaceText>
        </g>
        <Wire
          from={busWire.from}
          via={busWire.via}
          to={busWire.to}
          tone="lit"
          flow
          size={1.25}
        />
      </>
    );
  }

  // 11. HUMANOID & PRECISION ROBOTICS — Strain-wave joint actuator & PEEK link bench
  if (family === "robotics") {
    const primaryId = ids[0] ?? "actuators";
    const secondaryId = ids[1] ?? primaryId;
    const baseMount = k.slabOf({ x: -60, y: -28, w: 50, d: 52, r: 3 }, 0, 14, P, 3, 0.5);
    const gearHousing = k.cylinder(-35, -2, 22, 14, 24, P, 36, 0.6);
    const flexSpline = k.cylinder(-35, -2, 14, 38, 9, P, 30, 0.4);
    const gearKnurl = k.knurl(-35, -2, 22, 19, 34, 32, P, 0.3);
    const linkArm = k.slabOf({ x: -12, y: -14, w: 72, d: 24, r: 5 }, 16, 16, P, 4, 0.6);
    const linkSeam = k.sideSeam({ x: -12, y: -14, w: 72, d: 24, r: 5 }, 24, P, 4);
    const wristJoint = k.cylinder(48, -2, 11, 14, 22, P, 24, 0.4);
    const linkBolts = k.dotGrid(4, -7, 3, 2, 14, 32, P);
    return (
      <>
        <BenchStand />
        <g {...bind(primaryId)} transform={lift(primaryId)}>
          <Solid paths={baseMount} tone="lo" lit={active === primaryId} />
          <Solid
            paths={gearHousing}
            className="iso-copper"
            tone="mid"
            crease="lo"
            lit={active === primaryId}
            inner={<Line d={gearKnurl} tone="lo" />}
          />
          <Solid
            paths={flexSpline}
            className="iso-sage"
            tone="hi"
            lit={active === primaryId}
          />
        </g>
        <g {...bind(secondaryId)} transform={lift(secondaryId)}>
          <Solid
            paths={linkArm}
            className="iso-cool"
            tone="hi"
            crease="lo"
            lit={active === secondaryId}
            inner={<Line d={linkSeam} tone="faint" />}
          />
          <Dots points={linkBolts} size={0.75} tone="hi" />
          <Solid paths={wristJoint} tone="mid" lit={active === secondaryId} />
          <FaceText
            transform={k.topMatrix([2, -3], 32.5, P, "x")}
            size={4.1}
            tone="hi"
          >
            PEEK/RV
          </FaceText>
        </g>
      </>
    );
  }

  // 12. QUANTUM COMPUTING & CRYOGENICS — Multi-tier 10 mK dilution cryostat chandelier
  if (family === "quantum") {
    const primaryId = ids[0] ?? "cryostat";
    const secondaryId = ids[1] ?? primaryId;
    const plateTop = k.cylinder(0, -4, 38, 42, 4, P, 40, 0.5);
    const plateMid = k.cylinder(0, -4, 32, 26, 4, P, 36, 0.5);
    const plateBot = k.cylinder(0, -4, 24, 10, 4, P, 32, 0.5);
    const qpuPuck = k.cylinder(0, -4, 12, 2, 8, P, 24, 0.4);
    const valveBlock = k.slabOf({ x: -60, y: -16, w: 18, d: 24, r: 2 }, 4, 24, P, 3, 0.5);
    const coaxLeft = {
      from: k.iso([-22, -4, 42], P),
      to: k.iso([-16, -4, 12], P),
    };
    const coaxRight = {
      from: k.iso([22, -4, 42], P),
      to: k.iso([16, -4, 12], P),
    };
    const qpuDots = k.dotGrid(-6, -10, 2, 2, 12, 10.4, P);
    return (
      <>
        <BenchStand />
        <g {...bind(primaryId)} transform={lift(primaryId)}>
          <Solid paths={plateBot} className="iso-copper" tone="mid" lit={active === primaryId} />
          <Solid paths={plateMid} className="iso-copper" tone="hi" lit={active === primaryId} />
          <Solid paths={plateTop} className="iso-copper" tone="hi" crease="lo" lit={active === primaryId} />
          <Wire from={coaxLeft.from} to={coaxLeft.to} tone="blue" flow size={1.2} />
          <Wire from={coaxRight.from} to={coaxRight.to} tone="blue" flow size={1.2} />
          <FaceText
            transform={k.topMatrix([-14, -4], 46.5, P, "x")}
            size={4.1}
            tone="hi"
          >
            10mK 3He
          </FaceText>
        </g>
        <g {...bind(secondaryId)} transform={lift(secondaryId)}>
          <Solid paths={valveBlock} className="iso-cool" tone="mid" lit={active === secondaryId} />
          <Solid paths={qpuPuck} className="iso-sage" tone="hi" lit={active === secondaryId} />
          <Dots points={qpuDots} size={0.9} tone="hi" pulse />
        </g>
      </>
    );
  }

  // 9. ATOMIC CLOCKS — Rb-87 optical physics package
  return (
    <>
      <BenchStand />
      <Solid paths={CLK.shieldBack} tone="mid" crease="faint" />
      <g {...bind(first)}>
        <Solid paths={CLK.laserBarrel} tone="mid" crease="lo" lit={active === first} />
        <Solid
          paths={CLK.focusRing}
          tone="hi"
          lit={active === first}
          inner={<Line d={CLK.focusKnurl} tone="lo" />}
        />
        <Solid
          paths={CLK.cavity}
          tone="mid"
          crease="lo"
          lit={active === first}
          inner={<Line d={CLK.cavitySeam} tone="faint" />}
        />
        <Solid
          paths={CLK.vaporCell}
          className="iso-sage"
          tone="hi"
          crease="lo"
          lit={active === first}
        />
        <Line d={CLK.vaporRing} tone="lit" />
        <Dots points={CLK.atoms} size={1.1} tone="hi" pulse />
        <Wire
          from={CLK.probeBeam.from}
          to={CLK.probeBeam.to}
          tone="red"
          flow
          size={1.2}
        />
        <Solid paths={CLK.detector} tone="mid" crease="lo" lit={active === first} />
        <Solid paths={CLK.rfPost} className="iso-copper" tone="hi" lit={active === first} />
        <Wire
          from={CLK.rfWire.from}
          via={CLK.rfWire.via}
          to={CLK.rfWire.to}
          tone="green"
          size={1.1}
        />
        <FaceText
          transform={k.topMatrix([-6, 17], 36.2, P, "x")}
          size={4.4}
          tone="hi"
        >
          Rb-87
        </FaceText>
      </g>
    </>
  );
}

export const INSTRUMENT_META: Record<string, { fig: string; title: string }> = {
  batteries: { fig: "Fig 01", title: "Cell bench" },
  motors: { fig: "Fig 02", title: "Stator-rotor rig" },
  semiconductors: { fig: "Fig 03", title: "Wafer probe bench" },
  turbines: { fig: "Fig 04", title: "Blade vise" },
  aerospace: { fig: "Fig 05", title: "Rib & clevis" },
  optics: { fig: "Fig 06", title: "Optical rail" },
  hydrogen: { fig: "Fig 07", title: "PEM test stack" },
  magnets: { fig: "Fig 08", title: "Cryostat bore" },
  clocks: { fig: "Fig 09", title: "Rb-87 physics pkg" },
  "ai-datacenters": { fig: "Fig 10", title: "AI & GOES rack" },
  robotics: { fig: "Fig 11", title: "Strain-wave joint" },
  quantum: { fig: "Fig 12", title: "10 mK cryostat" },
};

export const DIAGRAM_SIZE = { width: W, height: H };
