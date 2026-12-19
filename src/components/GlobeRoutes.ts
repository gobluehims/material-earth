import * as THREE from "three";
import { isRegionalRoute, routeLegs } from "../data/routes";
import type { ProductRoute } from "../data/routes";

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
