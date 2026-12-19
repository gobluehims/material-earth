import {
  CylinderGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import type { BufferGeometry, Material, MeshToonMaterial } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createInkParts } from "./inkMotorRenderer";

export type MotorPart = "rotor" | "windings" | "structure";

const radians = Math.PI / 180;
const fieldLead = 28 * radians;
const slotPitch = 30 * radians;
const retainedTeeth = 9;

function appendArc(
  points: Vector2[],
  radius: number,
  from: number,
  to: number,
) {
  const segments = Math.ceil(Math.abs(to - from) / (5 * radians));
  for (let i = 0; i <= segments; i++) {
    const angle = from + (to - from) * (i / segments);
    points.push(
      new Vector2(radius * Math.cos(angle), radius * Math.sin(angle)),
    );
  }
}

function ringSector(
  outerRadius: number,
  innerRadius: number,
  from: number,
  to: number,
) {
  const points: Vector2[] = [];
  appendArc(points, outerRadius, from, to);
  appendArc(points, innerRadius, to, from);
  return new Shape(points);
}

function extrude(shape: Shape, depth: number, center: number) {
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(
    0,
    0,
    center - depth / 2,
  );
}

function merged(geometries: BufferGeometry[]) {
  const result = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return result;
}

function buildStator() {
  const points: Vector2[] = [];
  const end = 2 * Math.PI;
  appendArc(points, 2.42, end - retainedTeeth * slotPitch, end);
  for (let index = 0; index < retainedTeeth; index++) {
    const edge = end - index * slotPitch;
    const firstShoulder = edge - 0.24 * slotPitch;
    const secondShoulder = edge - 0.76 * slotPitch;
    appendArc(points, 1.99, edge, firstShoulder);
    appendArc(points, 1.58, firstShoulder, secondShoulder);
    appendArc(points, 1.99, secondShoulder, edge - slotPitch);
  }
  return new Shape(points);
}

function buildWindings() {
  const turns: BufferGeometry[] = [];
  for (let slot = 0; slot < retainedTeeth; slot++) {
    const angle = Math.PI / 2 + (slot + 0.5) * slotPitch;
    for (let turn = 0; turn < 3; turn++) {
      const radius = 1.7 + 0.09 * turn;
      const halfWidth = 0.174 + turn * 0.009;
      const endTurn = 1.35 + 0.11 * turn;
      const route = (offset: number, length: number, turnout = 0) =>
        new Vector3(
          (radius + turnout) * Math.cos(angle + offset),
          (radius + turnout) * Math.sin(angle + offset),
          length,
        );
      const loop = new CatmullRomCurve3(
        [
          route(-halfWidth, -1.08),
          route(-halfWidth, 1.08),
          route(-halfWidth * 0.73, endTurn - 0.03, 0.06),
          route(0, endTurn, 0.12),
          route(halfWidth * 0.73, endTurn - 0.03, 0.06),
          route(halfWidth, 1.08),
          route(halfWidth, -1.08),
          route(halfWidth * 0.73, -endTurn + 0.03, 0.06),
          route(0, -endTurn, 0.12),
          route(-halfWidth * 0.73, -endTurn + 0.03, 0.06),
        ],
        true,
      );
      turns.push(new TubeGeometry(loop, 42, 0.039, 7, true));
    }
  }
  return merged(turns);
}

function cylinder(radius: number, depth: number, position: number) {
  return new CylinderGeometry(radius, radius, depth, 48)
    .rotateX(Math.PI / 2)
    .translate(0, 0, position);
}

function makeFieldArrow() {
  const color = new MeshBasicMaterial({ color: "#176448" });
  const arrow = new Group();
  arrow.position.z = 2.06;
  const stem = new Mesh(new CylinderGeometry(0.033, 0.033, 1.1, 10), color);
  stem.rotateZ(-Math.PI / 2);
  stem.position.x = 0.93;
  const point = new Mesh(new ConeGeometry(0.112, 0.24, 20), color);
  point.rotateZ(-Math.PI / 2);
  point.position.x = 1.6;
  arrow.add(stem, point);
  return arrow;
}

export function createTractionMotorScene(
  canvas: HTMLCanvasElement,
  {
    onAngle,
    onPart,
    onUnavailable,
  }: {
    onAngle: (angle: number) => void;
    onPart: (part: MotorPart) => void;
    onUnavailable: () => void;
  },
) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) throw new Error("WebGL 2 is unavailable");

  const renderer = new WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 7.3;
  controls.maxDistance = 20;
  const home = new Vector3(4.8, 3.2, 10.1);

  scene.add(new HemisphereLight(0xffffff, 0x8a96aa, 1.5));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const ink = createInkParts();
  const steel = ink.toon("#a8b8bd");
  const face = ink.toon("#c3ccd8");
  const copper = ink.toon("#bd672f");
  const north = ink.toon("#bb483d");
  const south = ink.toon("#32679c");
  const shaft = ink.toon("#8796a7");
  const rotorSteel = ink.toon("#c5cbd2");
  const parts: Record<MotorPart, MeshToonMaterial[]> = {
    structure: [steel, face],
    windings: [copper],
    rotor: [north, south, rotorSteel],
  };
  const selectable: Mesh[] = [];

  function identify(group: Group, part?: MotorPart) {
    const solid = group.children[0] as Mesh;
    solid.userData.motorPart = part;
    selectable.push(solid);
    return group;
  }

  const statorShape = buildStator();
  const stack = merged(
    Array.from({ length: 15 }, (_, index) =>
      extrude(statorShape, 0.122, (index - 7) * 0.144),
    ),
  );
  scene.add(
    identify(ink.part(stack, steel, 34, false), "structure"),
    identify(ink.part(extrude(statorShape, 0.11, 1.13), face), "structure"),
    identify(ink.part(extrude(statorShape, 0.11, -1.13), face), "structure"),
    identify(ink.part(buildWindings(), copper, 0), "windings"),
  );

  const rotor = new Group();
  rotor.add(
    identify(ink.part(cylinder(1.29, 2.12, 0), rotorSteel), "rotor"),
    identify(ink.part(cylinder(0.41, 2.87, 0), shaft), "rotor"),
    identify(ink.part(cylinder(0.25, 3.78, 0), shaft), "rotor"),
    identify(
      ink.part(
        extrude(ringSector(1.47, 1.27, -68 * radians, 68 * radians), 2.15, 0),
        north,
      ),
      "rotor",
    ),
    identify(
      ink.part(
        extrude(ringSector(1.47, 1.27, 112 * radians, 248 * radians), 2.15, 0),
        south,
      ),
      "rotor",
    ),
  );
  const field = makeFieldArrow();
  scene.add(rotor, field);

  let playing = false;
  let angle = 0;
  let previousTime: number | null = null;
  let frame: number | null = null;
  let disposed = false;

  const updateAngle = (next: number) => {
    angle = next;
    rotor.rotation.z = angle * radians;
    field.rotation.z = rotor.rotation.z + fieldLead;
  };
  updateAngle(0);

  function render(now: number) {
    frame = null;
    if (document.hidden) return;
    if (playing) {
      if (previousTime !== null) {
        updateAngle((angle + Math.min(now - previousTime, 80) * 0.046) % 360);
        onAngle(angle);
      }
      previousTime = now;
    }
    renderer.render(scene, camera);
    if (playing) requestRender();
  }

  function requestRender() {
    if (!disposed && !document.hidden && frame === null)
      frame = requestAnimationFrame(render);
  }

  function resetView() {
    camera.position
      .copy(home)
      .multiplyScalar(Math.max(1, 1.18 / camera.aspect));
    controls.target.set(0, 0, 0);
    controls.update();
    requestRender();
  }

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    ink.setOutlineScale(height);
    requestRender();
  };
  resize();
  resetView();

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  controls.addEventListener("change", requestRender);

  const raycaster = new Raycaster();
  const pickPart = (clientX: number, clientY: number) => {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return undefined;
    raycaster.setFromCamera(
      new Vector2(
        ((clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((clientY - bounds.top) / bounds.height) * 2,
      ),
      camera,
    );
    return raycaster
      .intersectObjects(selectable, false)
      .find((hit) => hit.object.userData.motorPart)?.object.userData
      .motorPart as MotorPart | undefined;
  };
  let press: { id: number; x: number; y: number } | null = null;
  const pointerDown = (event: PointerEvent) => {
    press =
      event.isPrimary && event.button === 0
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
  };
  const pointerMove = (event: PointerEvent) => {
    if (press || event.buttons) {
      canvas.style.cursor = "grabbing";
      return;
    }
    canvas.style.cursor = pickPart(event.clientX, event.clientY)
      ? "pointer"
      : "grab";
  };
  const pointerUp = (event: PointerEvent) => {
    const start = press;
    press = null;
    if (
      !start ||
      start.id !== event.pointerId ||
      Math.hypot(start.x - event.clientX, start.y - event.clientY) > 8
    )
      return;
    const part = pickPart(event.clientX, event.clientY);
    if (part) onPart(part);
  };
  const pointerCancel = () => {
    press = null;
    canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("pointercancel", pointerCancel);

  const onVisibility = () => {
    previousTime = null;
    if (document.hidden) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    } else requestRender();
  };
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onUnavailable);

  return {
    setAngle(value: number) {
      updateAngle(value);
      requestRender();
    },
    setPlaying(value: boolean) {
      playing = value;
      previousTime = null;
      requestRender();
    },
    select(part: MotorPart) {
      for (const [name, materials] of Object.entries(parts)) {
        for (const material of materials) {
          material.emissive.setHex(name === part ? 0x364d2e : 0);
          material.emissiveIntensity = 0.65;
        }
      }
      requestRender();
    },
    resetView,
    dispose() {
      disposed = true;
      if (frame !== null) cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onUnavailable);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerCancel);
      controls.dispose();
      resizeObserver.disconnect();
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      scene.traverse((object) => {
        if (object instanceof Mesh || "geometry" in object) {
          const drawable = object as Mesh<BufferGeometry, Material>;
          geometries.add(drawable.geometry);
          materials.add(drawable.material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      ink.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
