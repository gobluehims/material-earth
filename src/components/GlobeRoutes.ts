import * as THREE from "three";
import { geoDistance, geoInterpolate } from "d3-geo";
import { isRegionalRoute, routeLegs } from "../data/routes";
import type { ProductRoute } from "../data/routes";
import type {
  StageTransferArc,
  SupplyChainFacility,
} from "../data/supply-chains";
import type {
  HiddenChampion,
  MaritimeChokepoint,
} from "../data/intel-overlays";

export function vectorFor(lat: number, lon: number, out = new THREE.Vector3()) {
  const a = THREE.MathUtils.degToRad(lat);
  const b = THREE.MathUtils.degToRad(lon);
  return out.set(
    Math.cos(a) * Math.cos(b),
    Math.sin(a),
    -Math.cos(a) * Math.sin(b),
  );
}

class RouteCurve extends THREE.Curve<THREE.Vector3> {
  private readonly lift: number;
  constructor(private readonly leg: ReturnType<typeof routeLegs>[number]) {
    super();
    this.lift = Math.min(0.23, 0.065 + leg.distance * 0.1);
  }

  getPoint(t: number, out = new THREE.Vector3()) {
    const [lon, lat] = this.leg.interpolate(t);
    return vectorFor(lat, lon, out).multiplyScalar(
      1.013 + Math.sin(Math.PI * t) * this.lift,
    );
  }
}

export function createGlobeRoute(route: ProductRoute) {
  const object = new THREE.Group();
  const legs = routeLegs(route);
  const curves = legs.map((leg) => new RouteCurve(leg));
  const core = new THREE.MeshBasicMaterial({
    color: 0xffcc83,
    toneMapped: false,
  });
  const halo = new THREE.MeshBasicMaterial({
    color: 0xffb66a,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    toneMapped: false,
  });
  const station = new THREE.MeshBasicMaterial({
    color: 0xffebbc,
    toneMapped: false,
  });
  const direction = new THREE.ConeGeometry(0.013, 0.038, 8);
  const upright = new THREE.Vector3(0, 1, 0);
  curves.forEach((curve, i) => {
    object.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 52, 0.0044, 6, false), core),
    );
    object.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 52, 0.011, 6, false), halo),
    );
    if (legs[i].distance > 0.025) {
      const arrow = new THREE.Mesh(direction, station);
      arrow.position.copy(curve.getPoint(0.74));
      arrow.quaternion.setFromUnitVectors(upright, curve.getTangent(0.74));
      object.add(arrow);
    }
  });

  const center = new THREE.Vector3();
  const regional = isRegionalRoute(route);
  const dot = new THREE.SphereGeometry(regional ? 0.0042 : 0.012, 12, 8);
  const glow = new THREE.SphereGeometry(regional ? 0.01 : 0.023, 12, 8);
  const positions = route.stops.map(({ lat, lon }) => vectorFor(lat, lon));
  positions.forEach((position) => {
    center.add(position);
    const endpoint = new THREE.Group();
    endpoint.position.copy(position).multiplyScalar(1.019);
    endpoint.add(new THREE.Mesh(dot, station), new THREE.Mesh(glow, halo));
    object.add(endpoint);
  });
  if (center.lengthSq() < 0.000001) center.copy(positions[0]);
  center.normalize();
  // An off-axis view exposes the lift of the geodesic without changing its path.
  const planeNormal = positions[0]
    .clone()
    .cross(positions[positions.length - 1]);
  if (planeNormal.lengthSq() > 0.000001)
    center.addScaledVector(planeNormal.normalize(), 0.7).normalize();
  center.multiplyScalar(4);

  const pulse = new THREE.Group();
  const light = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  pulse.add(new THREE.Mesh(dot, light), new THREE.Mesh(glow, halo));
  object.add(pulse);
  const durations = legs.map(
    (leg) => (regional ? 2 : 0.7) + leg.distance * 3.6,
  );
  const total = durations.reduce((sum, duration) => sum + duration, 0);
  let elapsed = 0;

  return {
    object,
    center,
    update(delta: number, animated: boolean) {
      pulse.visible = animated;
      if (!animated) return;
      elapsed = (elapsed + delta) % total;
      let phase = elapsed;
      let i = 0;
      while (i < durations.length - 1 && phase >= durations[i]) {
        phase -= durations[i];
        i += 1;
      }
      curves[i].getPoint(phase / durations[i], pulse.position);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>([direction]);
      object.traverse((child) => {
        if (child instanceof THREE.Mesh) geometries.add(child.geometry);
      });
      geometries.forEach((geometry) => geometry.dispose());
      [core, halo, station, light].forEach((material) => material.dispose());
    },
  };
}

type Viewport = {
  x: number;
  y: number;
  width: number;
  height: number;
  camera: THREE.OrthographicCamera;
};
type LabelBox = {
  left: number;
  top: number;
  width: number;
  height: number;
  x: number;
  y: number;
};
const labelSizes = new WeakMap<
  HTMLElement,
  { width: number; height: number }
>();

export function placeRouteLabels(
  route: ProductRoute,
  labels: HTMLElement,
  viewports: Viewport[],
  direction: THREE.Vector3,
) {
  const projected = new THREE.Vector3();
  const accepted: LabelBox[] = [];
  const last = route.stops.length - 1;
  const order = [0, last, ...route.stops.slice(1, last).map((_, i) => i + 1)];

  for (const i of order) {
    const label = labels.children[i] as HTMLElement | undefined;
    if (!label) continue;
    label.style.visibility = "hidden";
    const { lat, lon } = route.stops[i];
    vectorFor(lat, lon, projected);
    const facing = projected.dot(direction);
    const viewport =
      facing > 0.04 ? viewports[0] : facing < -0.04 ? viewports[1] : undefined;
    if (!viewport) continue;
    projected.multiplyScalar(1.019).project(viewport.camera);
    const x = viewport.x + (projected.x * 0.5 + 0.5) * viewport.width;
    const y = viewport.y + (-projected.y * 0.5 + 0.5) * viewport.height;
    const size = labelSizes.get(label) ?? {
      width: label.offsetWidth,
      height: label.offsetHeight,
    };
    labelSizes.set(label, size);
    const { width, height } = size;
    const top = y - height / 2;
    const topInset = viewports.length > 1 ? 36 : 3;
    if (
      top < viewport.y + topInset ||
      top + height > viewport.y + viewport.height - 3
    )
      continue;
    if (
      i !== 0 &&
      i !== last &&
      accepted.some((box) => Math.hypot(x - box.x, y - box.y) < 23)
    )
      continue;

    const left = [x + 8, x - 8 - width].find(
      (candidate) =>
        candidate >= viewport.x + 3 &&
        candidate + width <= viewport.x + viewport.width - 3 &&
        !accepted.some(
          (box) =>
            top < box.top + box.height + 2 &&
            top + height + 2 > box.top &&
            candidate < box.left + box.width + 2 &&
            candidate + width + 2 > box.left,
        ),
    );
    if (left === undefined) continue;
    accepted.push({ left, top, width, height, x, y });
    label.style.transform = `translate(${left}px, ${top}px)`;
    label.style.visibility = "visible";
  }
}

class TransferArcCurve extends THREE.Curve<THREE.Vector3> {
  private readonly interpolate: (t: number) => [number, number];
  private readonly lift: number;

  constructor(arc: StageTransferArc) {
    super();
    const from: [number, number] = [arc.fromLon, arc.fromLat];
    const to: [number, number] = [arc.toLon, arc.toLat];
    this.interpolate = geoInterpolate(from, to);
    const distance = geoDistance(from, to);
    this.lift = Math.min(0.24, 0.065 + distance * 0.1);
  }

  getPoint(t: number, out = new THREE.Vector3()) {
    const [lon, lat] = this.interpolate(t);
    return vectorFor(lat, lon, out).multiplyScalar(
      1.013 + Math.sin(Math.PI * t) * this.lift,
    );
  }
}

export interface GlobeFacilityPoint {
  atlasKey: string;
  facility: SupplyChainFacility;
  stageName: string;
  techShortLabel: string;
  color: string;
  role: "tech" | "disrupted" | "alternative" | "stalled";
}

export interface GlobeArcLine {
  atlasKey: string;
  arc: StageTransferArc;
  color: string;
}

export function createSupplyChainGlobeLayer(
  arcs: readonly GlobeArcLine[],
  facilities: readonly GlobeFacilityPoint[],
  accentHex: string,
  selectedFacilityKey: string | null,
  options: {
    showArcs?: boolean;
    showPlants?: boolean;
    showMaritime?: boolean;
    chokepoints?: readonly MaritimeChokepoint[];
    selectedChokepoint?: string | null;
    showHiddenChampions?: boolean;
    champions?: readonly HiddenChampion[];
    selectedChampion?: string | null;
    championShockId?: string | null;
    focusCenter?: [number, number] | null;
  } = {},
) {
  const showArcs = options.showArcs ?? true;
  const showPlants = options.showPlants ?? true;
  const showMaritime = options.showMaritime ?? false;
  const chokepoints = options.chokepoints ?? [];
  const selectedChokepoint = options.selectedChokepoint ?? null;
  const showHiddenChampions = options.showHiddenChampions ?? false;
  const champions = options.champions ?? [];
  const selectedChampion = options.selectedChampion ?? null;
  const championShockId = options.championShockId ?? null;
  const selectedCpObj = selectedChokepoint
    ? chokepoints.find((c) => c.id === selectedChokepoint)
    : undefined;
  const highlightedArcIds = selectedCpObj
    ? new Set(selectedCpObj.linkedArcIds)
    : null;
  const object = new THREE.Group();
  const materials = new Map<string, THREE.MeshBasicMaterial>();
  const disposableMats: THREE.Material[] = [];

  const getMat = (
    key: string,
    hex: string | number,
    opacity = 1,
    depthWrite = true,
  ) => {
    const fullKey = `${key}:${hex}:${opacity}:${depthWrite}`;
    const cached = materials.get(fullKey);
    if (cached) return cached;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex),
      transparent: opacity < 1,
      opacity,
      depthWrite,
      toneMapped: false,
      side: key.startsWith("strait") ? THREE.DoubleSide : THREE.FrontSide,
    });
    materials.set(fullKey, mat);
    disposableMats.push(mat);
    return mat;
  };

  const nodeWhiteMat = getMat("white", 0xf7faf4, 1, true);
  const selectedMat = getMat("selected", 0xffe49e, 1, true);
  const pulseMat = getMat("pulse", 0xffffff, 1, true);
  const stalledMat = getMat("stalled", "#ff7a61", 1, true);
  const stalledHaloMat = getMat("stalled-halo", "#ff7a61", 0.34, false);
  const straitRingMat = getMat("strait-ring", "#4fd1e8", 0.82, false);
  const straitSelectedMat = getMat("strait-sel", "#ffe49e", 0.96, false);
  const straitCoreMat = getMat("strait-core", "#7ee8fa", 1, true);

  const dense = facilities.length > 35;
  const arrowGeo = new THREE.ConeGeometry(0.011, 0.032, 8);
  const dotGeo = new THREE.SphereGeometry(dense ? 0.0095 : 0.011, 10, 8);
  const selectedDotGeo = new THREE.SphereGeometry(0.017, 14, 10);
  const stalledGeo = new THREE.OctahedronGeometry(0.0155, 0);
  const glowGeo = new THREE.SphereGeometry(dense ? 0.019 : 0.022, 10, 8);
  const pulseGeo = new THREE.SphereGeometry(0.009, 8, 6);
  const straitRingGeo = new THREE.RingGeometry(0.024, 0.036, 28);
  const straitOuterGeo = new THREE.RingGeometry(0.044, 0.052, 28);
  const straitCoreGeo = new THREE.OctahedronGeometry(0.014, 0);
  const champDiamondGeo = new THREE.OctahedronGeometry(0.0155, 0);
  const champSelectedGeo = new THREE.OctahedronGeometry(0.021, 0);
  const champRingGeo = new THREE.RingGeometry(0.021, 0.03, 24);
  const champGoldMat = getMat("champ-gold", "#f6c954", 1, true);
  const champRingMat = getMat("strait-champ-ring", "#f6c954", 0.72, false);
  const champShockMat = getMat("champ-shock", "#ff5e57", 1, true);
  const champShockRingMat = getMat("strait-champ-shock", "#ff5e57", 0.85, false);
  const upright = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);

  const animatedArcs: {
    curve: TransferArcCurve;
    pulse: THREE.Mesh;
    duration: number;
    offset: number;
  }[] = [];

  const center = new THREE.Vector3();

  if (showArcs) {
    const arcDense = arcs.length > 20;
    arcs.forEach((entry, index) => {
      const { arc, color } = entry;
      const isHighlightedByStrait = highlightedArcIds
        ? highlightedArcIds.has(arc.id)
        : false;
      const isDimmedByStrait = Boolean(highlightedArcIds && !isHighlightedByStrait);
      const curve = new TransferArcCurve(arc);
      const dist = geoDistance(
        [arc.fromLon, arc.fromLat],
        [arc.toLon, arc.toLat],
      );
      const arcHex = isHighlightedByStrait
        ? "#4fd1e8"
        : color || accentHex || "#bdd0a1";
      const coreOpacity = isHighlightedByStrait
        ? 0.96
        : isDimmedByStrait
          ? 0.16
          : arc.kind === "documented"
            ? arcDense
              ? 0.78
              : 0.95
            : arcDense
              ? 0.52
              : 0.72;
      const coreMat = getMat("arc-core", arcHex, coreOpacity, !isDimmedByStrait);
      const haloMat = getMat(
        "arc-halo",
        arcHex,
        isHighlightedByStrait ? 0.24 : arcDense ? 0.1 : 0.18,
        false,
      );
      const segs = arcDense && !isHighlightedByStrait ? 28 : 44;
      const tubeR = isHighlightedByStrait
        ? 0.0046
        : arcDense
          ? 0.0028
          : 0.0038;
      object.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, segs, tubeR, 5, false),
          coreMat,
        ),
      );
      if (!arcDense || isHighlightedByStrait) {
        object.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curve, segs, 0.0095, 5, false),
            haloMat,
          ),
        );
      }
      if ((!arcDense || isHighlightedByStrait) && !isDimmedByStrait && dist > 0.04) {
        const arrow = new THREE.Mesh(arrowGeo, nodeWhiteMat);
        arrow.position.copy(curve.getPoint(0.72));
        arrow.quaternion.setFromUnitVectors(upright, curve.getTangent(0.72));
        object.add(arrow);
      }
      if (!isDimmedByStrait && (!arcDense || isHighlightedByStrait || index % 3 === 0)) {
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        object.add(pulse);
        animatedArcs.push({
          curve,
          pulse,
          duration: 2.2 + dist * 2.8,
          offset: (index * 0.37) % 1,
        });
      }
      center.add(vectorFor(arc.fromLat, arc.fromLon));
      center.add(vectorFor(arc.toLat, arc.toLon));
    });
  }

  if (showMaritime && chokepoints.length > 0) {
    const placeBuoy = (lat: number, lon: number, isSelected: boolean) => {
      const normal = vectorFor(lat, lon).normalize();
      const group = new THREE.Group();
      group.position.copy(normal).multiplyScalar(1.016);
      group.quaternion.setFromUnitVectors(zAxis, normal);
      group.add(
        new THREE.Mesh(
          straitRingGeo,
          isSelected ? straitSelectedMat : straitRingMat,
        ),
        new THREE.Mesh(
          straitOuterGeo,
          getMat(
            "strait-outer",
            isSelected ? "#ffe49e" : "#4fd1e8",
            isSelected ? 0.55 : 0.32,
            false,
          ),
        ),
        new THREE.Mesh(straitCoreGeo, isSelected ? selectedMat : straitCoreMat),
      );
      object.add(group);
    };
    for (const cp of chokepoints) {
      const isSelected = selectedChokepoint === cp.id;
      placeBuoy(cp.lat, cp.lon, isSelected);
      if (cp.secondaryLat !== undefined && cp.secondaryLon !== undefined) {
        placeBuoy(cp.secondaryLat, cp.secondaryLon, isSelected);
      }
    }
  }

  if (showPlants) {
    facilities.forEach((pt) => {
      const { facility, color, role, atlasKey } = pt;
      const pos = vectorFor(facility.lat, facility.lon);
      center.add(pos);
      const isSelected =
        selectedFacilityKey === atlasKey ||
        selectedFacilityKey === facility.id;
      const isStalled = role === "stalled";
      const pinColor = color || accentHex || "#bdd0a1";
      const pinMat = isSelected
        ? selectedMat
        : isStalled
          ? stalledMat
          : getMat("pin", pinColor, 1, true);
      const pinHaloMat = isStalled
        ? stalledHaloMat
        : getMat("pin-halo", pinColor, dense ? 0.18 : 0.24, false);

      const node = new THREE.Group();
      node.position.copy(pos).multiplyScalar(isStalled ? 1.022 : 1.018);
      node.add(
        new THREE.Mesh(
          isSelected ? selectedDotGeo : isStalled ? stalledGeo : dotGeo,
          pinMat,
        ),
        new THREE.Mesh(glowGeo, pinHaloMat),
      );
      object.add(node);
    });
  }

  if (showHiddenChampions && champions.length > 0) {
    for (const hc of champions) {
      const normal = vectorFor(hc.lat, hc.lon).normalize();
      const isShocked = championShockId === hc.id;
      const isSel = selectedChampion === hc.id || isShocked;
      const group = new THREE.Group();
      group.position.copy(normal).multiplyScalar(isSel ? 1.025 : 1.021);
      group.quaternion.setFromUnitVectors(zAxis, normal);
      group.add(
        new THREE.Mesh(
          isSel ? champSelectedGeo : champDiamondGeo,
          isShocked ? champShockMat : isSel ? selectedMat : champGoldMat,
        ),
        new THREE.Mesh(
          champRingGeo,
          isShocked ? champShockRingMat : champRingMat,
        ),
      );
      object.add(group);
    }
  }

  if (options.focusCenter) {
    center.copy(vectorFor(options.focusCenter[1], options.focusCenter[0]));
  } else if (center.lengthSq() < 0.05) {
    center.copy(vectorFor(24, 102));
  }
  center.normalize().multiplyScalar(4);

  let elapsed = 0;

  return {
    object,
    center,
    update(delta: number, animated: boolean) {
      if (animated) elapsed += delta;
      animatedArcs.forEach((entry) => {
        entry.pulse.visible = animated;
        if (!animated) return;
        const t = (elapsed / entry.duration + entry.offset) % 1;
        entry.curve.getPoint(t, entry.pulse.position);
      });
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>([
        arrowGeo,
        dotGeo,
        selectedDotGeo,
        stalledGeo,
        glowGeo,
        pulseGeo,
        straitRingGeo,
        straitOuterGeo,
        straitCoreGeo,
        champDiamondGeo,
        champSelectedGeo,
        champRingGeo,
      ]);
      object.traverse((child) => {
        if (child instanceof THREE.Mesh) geometries.add(child.geometry);
      });
      geometries.forEach((geometry) => geometry.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
