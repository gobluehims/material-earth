import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  geoContains,
  geoEquirectangular,
  geoPath,
  geoGraticule10,
  geoCentroid,
} from "d3-geo";
import { Plus, Minus, RotateCcw, Pause, Play } from "lucide-react";
import type { Countries } from "./WorldMap";
import type { Site } from "../types";
import type { State } from "../state";
import { canonicalCountry, data } from "../data";
import { groupProjectedSites, siteKind } from "../data/geography.mjs";
import type { ProductRoute } from "../data/routes";
import {
  countryDepthProfile,
  FACILITY_STATE_LABELS,
  type GlobeCountryScore,
  type SupplyChainStage,
  type TechnologySupplyChain,
} from "../data/supply-chains";
import type {
  EconomyDuelResult,
  StressTestResult,
} from "../data/supply-chains/atlas";
import type {
  HiddenChampion,
  MaritimeChokepoint,
} from "../data/intel-overlays";
import {
  createGlobeRoute,
  createSupplyChainGlobeLayer,
  placeRouteLabels,
  vectorFor,
  type GlobeArcLine,
  type GlobeFacilityPoint,
} from "./GlobeRoutes";
import {
  GeographyPreview,
  SiteGroupPopover,
  type Preview,
} from "./GeographyPreview";

export interface SupplyChainMapOverlay {
  mode: "tech-stage" | "global" | "stress" | "duel" | "champion-shock";
  chain?: TechnologySupplyChain;
  stage?: SupplyChainStage;
  accent: string;
  showShading: boolean;
  showPlants: boolean;
  showArcs: boolean;
  showMaritime?: boolean;
  chokepoints?: readonly MaritimeChokepoint[];
  selectedChokepoint?: string | null;
  onChokepoint?: (id: string | null) => void;
  showHiddenChampions?: boolean;
  champions?: readonly HiddenChampion[];
  selectedChampion?: string | null;
  championShockId?: string | null;
  onChampion?: (id: string | null) => void;
  shockSummaryLabel?: string;
  facilities: GlobeFacilityPoint[];
  arcs: GlobeArcLine[];
  countryScores: Map<string, GlobeCountryScore>;
  countryRoles?: StressTestResult["countryRoles"];
  duelCountryRoles?: EconomyDuelResult["duelCountryRoles"];
  duelLabels?: { countryA: string; countryB: string };
  plantCountByCountry?: Map<string, number>;
  subsegmentKey?: string;
  activeSubsegmentLabel?: string;
  legendSummary?: string;
  selectedFacility: string | null;
  focusCenter?: [number, number] | null;
  onFacility: (atlasKey: string) => void;
  onStage?: (stageId: string) => void;
}

type Props = {
  world: Countries | null;
  sites: Site[];
  route?: ProductRoute;
  supplyChain?: SupplyChainMapOverlay;
  focusPoint?: { lat: number; lon: number; key: number } | null;
  state: State;
  color: string;
  materialName: string;
  onSite: (id: string) => void;
  onCountry: (id: string) => void;
  onInteract: () => void;
  onPatch: (p: Partial<State>) => void;
  hidden: boolean;
};
type Viewport = {
  id: "near" | "opposite";
  x: number;
  y: number;
  width: number;
  height: number;
  camera: THREE.OrthographicCamera;
};

export function Globe(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const markers = useRef<HTMLDivElement>(null);
  const chainMarkers = useRef<HTMLDivElement>(null);
  const maritimeMarkers = useRef<HTMLDivElement>(null);
  const championMarkers = useRef<HTMLDivElement>(null);
  const routeLabels = useRef<HTMLDivElement>(null);
  const markerGroups = useRef(new Map<number, Site[]>());
  const dismissed = useRef(false);
  const suppressHoverUntil = useRef(0);
  const previewId = `globe-preview-${useId().replaceAll(":", "")}`;
  const api = useRef<{
    zoom: (direction: number) => void;
    reset: () => void;
    focus: (lat: number, lon: number, zoomTo?: number) => void;
    render: () => void;
  } | null>(null);
  const live = useRef(props);
  live.current = props;
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(true);
  const animateRoute = useRef(playing);
  animateRoute.current = playing;
  const [coverage, setCoverage] = useState({ symbols: 0, records: 0 });
  const [hover, setHover] = useState<{
    key: string;
    preview: Preview;
    x: number;
    y: number;
  } | null>(null);
  const [openGroup, setOpenGroup] = useState<{
    sites: Site[];
    x: number;
    y: number;
    trigger: HTMLButtonElement;
  } | null>(null);
  const groupTrigger = useRef<HTMLButtonElement | null>(null);
  const closeGroup = () => {
    const trigger = groupTrigger.current;
    if (!trigger) return;
    groupTrigger.current = null;
    setOpenGroup(null);
    requestAnimationFrame(() => trigger.focus());
  };
  const selectGroupSite = (id: string) => {
    groupTrigger.current = null;
    dismissed.current = true;
    suppressHoverUntil.current = performance.now() + 450;
    setHover(null);
    props.onSite(id);
    setOpenGroup(null);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const button = Array.from(
          markers.current?.querySelectorAll<HTMLButtonElement>(
            ".mineral-marker",
          ) ?? [],
        ).find((candidate) => candidate.dataset.siteId === id);
        button?.focus();
      }),
    );
  };

  const position = (clientX: number, clientY: number) => {
    const rect = host.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(148, Math.min(rect.width - 148, clientX - rect.left)),
      y: Math.max(105, Math.min(rect.height - 12, clientY - rect.top - 8)),
    };
  };
  const showMarker = (index: number, clientX: number, clientY: number) => {
    if (dismissed.current || performance.now() < suppressHoverUntil.current)
      return;
    const sites = markerGroups.current.get(index);
    if (!sites?.length) return;
    if (live.current.state.autoRotate) live.current.onInteract();
    setHover({
      key: `marker-${index}`,
      preview: { kind: "site", sites },
      ...position(clientX, clientY),
    });
  };
  const openMarker = (index: number, target: HTMLButtonElement) => {
    const sites = markerGroups.current.get(index);
    if (!sites?.length) return;
    live.current.onInteract();
    setHover(null);
    if (sites.length === 1) {
      live.current.onSite(sites[0].id);
      return;
    }
    const rect = target.getBoundingClientRect();
    groupTrigger.current = target;
    setOpenGroup({
      sites,
      trigger: target,
      ...position(rect.left + rect.width / 2, rect.top + rect.height / 2),
    });
  };
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissed.current = true;
        setHover(null);
        closeGroup();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    dismissed.current = false;
    groupTrigger.current = null;
    setHover(null);
    setOpenGroup(null);
  }, [
    props.state.view,
    props.state.material,
    props.state.measure,
    props.state.geoLayer,
    props.state.supplyStage,
    props.state.supplyChem,
    props.sites,
    props.route,
  ]);

  useEffect(() => {
    const element = host.current;
    if (!element || !props.world) return;
    const container: HTMLDivElement = element;
    const world = props.world;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setFailed(true);
      setLoading(false);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x0b1013, 0);
    renderer.setScissorTest(true);
    element.prepend(renderer.domElement);
    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D Earth. Drag to rotate; scroll to zoom. Use arrow keys to rotate. Both sides adds a linked opposite hemisphere.",
    );
    renderer.domElement.setAttribute("aria-describedby", previewId);
    renderer.domElement.tabIndex = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(
      -1.25,
      1.25,
      1.25,
      -1.25,
      0.1,
      20,
    );
    const oppositeCamera = camera.clone();
    const home = vectorFor(17, 5).multiplyScalar(4);
    let route = live.current.route;
    let routeVariant = live.current.state.variant;
    let routeLayer = route ? createGlobeRoute(route) : undefined;
    if (routeLayer) scene.add(routeLayer.object);
    let lastChainKey = "";
    let lastChainStageKey = "";
    let chainLayer:
      | ReturnType<typeof createSupplyChainGlobeLayer>
      | undefined;
    if (live.current.supplyChain) {
      const sc = live.current.supplyChain;
      lastChainKey = `${sc.mode}:${sc.chain?.technologyId ?? "global"}:${sc.stage?.id ?? "all"}:${sc.showPlants}:${sc.showArcs}:${sc.showMaritime ?? false}:${sc.selectedChokepoint ?? ""}:${sc.showHiddenChampions ?? false}:${sc.selectedChampion ?? ""}:${sc.championShockId ?? ""}:${sc.selectedFacility ?? ""}:${sc.focusCenter?.join(",") ?? ""}:${sc.facilities.map((f) => `${f.atlasKey}:${f.role}`).join(",")}:${sc.arcs.map((a) => a.atlasKey).join(",")}`;
      lastChainStageKey = `${sc.mode}:${sc.chain?.technologyId ?? "global"}:${sc.stage?.id ?? "all"}:${sc.focusCenter?.join(",") ?? ""}`;
      chainLayer = createSupplyChainGlobeLayer(
        sc.arcs,
        sc.facilities,
        sc.accent,
        sc.selectedFacility,
        {
          showArcs: sc.showArcs,
          showPlants: sc.showPlants,
          showMaritime: sc.showMaritime,
          chokepoints: sc.chokepoints,
          selectedChokepoint: sc.selectedChokepoint,
          showHiddenChampions: sc.showHiddenChampions,
          champions: sc.champions,
          selectedChampion: sc.selectedChampion,
          championShockId: sc.championShockId,
          focusCenter: sc.focusCenter,
        },
      );
      scene.add(chainLayer.object);
    }
    camera.position.copy(chainLayer?.center ?? routeLayer?.center ?? home);
    camera.lookAt(0, 0, 0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.55;
    controls.minZoom = 0.8;
    controls.maxZoom = 2.8;
    controls.zoomSpeed = 0.6;
    let dragging = false;
    let target: THREE.Vector3 | null = null;
    let frame = 0;
    let last = 0;
    let inRender = false;
    let disposed = false;
    let contextLost = false;
    const requestRender = () => {
      if (
        disposed ||
        contextLost ||
        live.current.hidden ||
        document.hidden ||
        frame !== 0
      )
        return;
      frame = requestAnimationFrame(render);
    };
    const onStart = () => {
      dragging = true;
      target = null;
      groupTrigger.current = null;
      setHover(null);
      setOpenGroup(null);
      live.current.onInteract();
      requestRender();
    };
    const onEnd = () => {
      dragging = false;
      requestRender();
    };
    const onControlsChange = () => {
      if (!inRender) requestRender();
    };
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);
    controls.addEventListener("change", onControlsChange);

    const sphereGeo = new THREE.SphereGeometry(1, 96, 64);
    const sphereMat = new THREE.MeshPhongMaterial({
      color: 0xc9d8dc,
      shininess: 14,
      specular: 0x1c3a44,
    });
    const earth = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(earth);
    scene.add(new THREE.AmbientLight(0xc2d5db, 1.15));
    const light = new THREE.DirectionalLight(0xfff6dc, 2.15);
    light.position.set(3.2, 4, 2.4);
    scene.add(light);
    const rimLight = new THREE.DirectionalLight(0x6ea8c9, 0.7);
    rimLight.position.set(-4, -1.5, -3);
    scene.add(rimLight);
    const atmosphereMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {},
      vertexShader:
        "varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "varying vec3 n; varying vec3 v; void main(){float fresnel=1.-abs(dot(n,v));float glow=pow(fresnel,3.2)*.34+pow(fresnel,7.)*.22;gl_FragColor=vec4(.44,.68,.78,glow);}",
    });
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.032, 64, 48),
      atmosphereMat,
    );
    scene.add(atmosphere);
    const starPositions = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const u = ((i * 0.61803398875) % 1) * 2 - 1;
      const theta = i * 2.399963229728653;
      const r = 11.5 + (i % 5) * 0.4;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      starPositions[i * 3] = r * s * Math.cos(theta);
      starPositions[i * 3 + 1] = r * u;
      starPositions[i * 3 + 2] = r * s * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xbfd4dc,
      size: 1.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
    let natural: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      "/earth.jpg",
      (texture) => {
        natural = texture;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(
          4,
          renderer.capabilities.getMaxAnisotropy(),
        );
        sphereMat.map = texture;
        sphereMat.needsUpdate = true;
        setLoading(false);
        requestRender();
      },
      undefined,
      () => {
        setLoading(false);
        requestRender();
      },
    );
    const atlasCanvas = document.createElement("canvas");
    atlasCanvas.width = 2048;
    atlasCanvas.height = 1024;
    const context = atlasCanvas.getContext("2d")!;
    const projection = geoEquirectangular()
      .translate([1024, 512])
      .scale(2048 / (2 * Math.PI));
    const path = geoPath(projection, context);
    context.fillStyle = "#142932";
    context.fillRect(0, 0, 2048, 1024);
    context.strokeStyle = "#2c434c";
    context.lineWidth = 0.6;
    context.beginPath();
    path(geoGraticule10());
    context.stroke();
    world.features.forEach((feature) => {
      context.beginPath();
      path(feature);
      context.fillStyle = "#466260";
      context.fill();
      context.strokeStyle = "#8b9d91";
      context.lineWidth = 0.8;
      context.stroke();
    });
    const atlas = new THREE.CanvasTexture(atlasCanvas);
    atlas.colorSpace = THREE.SRGBColorSpace;
    const boundaryCanvas = document.createElement("canvas");
    boundaryCanvas.width = 2048;
    boundaryCanvas.height = 1024;
    const boundaryContext = boundaryCanvas.getContext("2d")!;
    const boundaryPath = geoPath(projection, boundaryContext);
    const boundaryTexture = new THREE.CanvasTexture(boundaryCanvas);
    boundaryTexture.colorSpace = THREE.SRGBColorSpace;
    const overlayMat = new THREE.MeshBasicMaterial({
      map: boundaryTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });
    const overlay = new THREE.Mesh(
      new THREE.SphereGeometry(1.001, 96, 64),
      overlayMat,
    );
    scene.add(overlay);
    let lastBoundaryKey = "__init__";
    let lastStyle = "";
    const configureProjection = (
      target: THREE.OrthographicCamera,
      width: number,
      height: number,
    ) => {
      const aspect = width / Math.max(1, height);
      const extent =
        (routeLayer || chainLayer ? 1.13 : width > 650 ? 1.08 : 1.14) /
        Math.min(1, aspect);
      target.left = -extent * aspect;
      target.right = extent * aspect;
      target.top = extent;
      target.bottom = -extent;
      target.updateProjectionMatrix();
    };
    const layout = (both: boolean): Viewport[] => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!both) return [{ id: "near", x: 0, y: 0, width, height, camera }];
      if (width >= 620) {
        const half = width / 2;
        return [
          { id: "near", x: 0, y: 0, width: half, height, camera },
          {
            id: "opposite",
            x: half,
            y: 0,
            width: width - half,
            height,
            camera: oppositeCamera,
          },
        ];
      }
      const half = height / 2;
      return [
        { id: "near", x: 0, y: 0, width, height: half, camera },
        {
          id: "opposite",
          x: 0,
          y: half,
          width,
          height: height - half,
          camera: oppositeCamera,
        },
      ];
    };
    const resize = () => {
      if (element.clientWidth && element.clientHeight) {
        renderer.setSize(element.clientWidth, element.clientHeight);
        requestRender();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    const raycaster = new THREE.Raycaster();
    const countryAt = (lat: number, lon: number) => {
      const feature = world.features.find((item) =>
        geoContains(item, [lon, lat]),
      );
      return feature ? canonicalCountry(feature.properties.name) : null;
    };
    const raycast = (event: MouseEvent | PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const viewports = layout(live.current.state.view === "both");
      const viewport = viewports.find(
        (item) =>
          x >= item.x &&
          x <= item.x + item.width &&
          y >= item.y &&
          y <= item.y + item.height,
      );
      if (!viewport) return null;
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((x - viewport.x) / viewport.width) * 2 - 1,
          -((y - viewport.y) / viewport.height) * 2 + 1,
        ),
        viewport.camera,
      );
      const hit = raycaster.intersectObject(earth)[0];
      if (!hit) return null;
      const point = hit.point.normalize();
      const lon = (Math.atan2(-point.z, point.x) * 180) / Math.PI;
      const lat = (Math.asin(point.y) * 180) / Math.PI;
      return countryAt(lat, lon);
    };
    let down = { x: 0, y: 0 };
    const pointerDown = (event: PointerEvent) => {
      down = { x: event.clientX, y: event.clientY };
      setHover(null);
    };
    const pointerMove = (event: PointerEvent) => {
      if (live.current.route || dismissed.current) return;
      if (dragging || event.buttons) {
        setHover(null);
        return;
      }
      const country = raycast(event);
      if (!country) {
        setHover(null);
        return;
      }
      if (live.current.state.autoRotate) live.current.onInteract();
      if (live.current.supplyChain) {
        const sc = live.current.supplyChain;
        if (sc.mode === "duel") {
          const role = sc.duelCountryRoles?.get(country);
          setHover({
            key: `intel-country-${country}`,
            preview: {
              kind: "intel-country",
              country,
              eyebrow: `Economy Duel · ${sc.duelLabels?.countryA ?? "A"} vs. ${sc.duelLabels?.countryB ?? "B"}`,
              summary: role
                ? role.label
                : "Outside the two compared economies. Click to inspect.",
              plantCount: role?.facilityCount ?? 0,
            },
            ...position(event.clientX, event.clientY),
          });
          return;
        }
        if (sc.mode === "stress" || sc.mode === "champion-shock") {
          const role = sc.countryRoles?.get(country);
          setHover({
            key: `intel-country-${country}`,
            preview: {
              kind: "intel-country",
              country,
              eyebrow:
                sc.mode === "champion-shock"
                  ? "Single-Company Shock Cascade"
                  : "Chokepoint stress-test",
              summary: role
                ? role.label
                : "Not directly inside the disrupted hub or operating alternative set.",
              plantCount: role?.facilityCount ?? 0,
            },
            ...position(event.clientX, event.clientY),
          });
          return;
        }
        if (sc.mode === "global") {
          const count = sc.plantCountByCountry?.get(country) ?? 0;
          setHover({
            key: `intel-country-${country}`,
            preview: {
              kind: "intel-country",
              country,
              eyebrow: "Global 12-technology atlas",
              summary:
                count > 0
                  ? `Active across mapped verified supply-chain infrastructure. Click to inspect ${country}.`
                  : `Click to inspect ${country} across all 12 technologies.`,
              plantCount: count,
            },
            ...position(event.clientX, event.clientY),
          });
          return;
        }
        if (sc.chain && sc.stage) {
          const score = sc.countryScores.get(country);
          const depth = countryDepthProfile(sc.chain, country);
          setHover({
            key: `chain-country-${country}`,
            preview: {
              kind: "chain-country",
              country,
              stageName: sc.stage.name,
              score,
              furthestStageLabel: depth?.furthestStageLabel,
            },
            ...position(event.clientX, event.clientY),
          });
          return;
        }
      }
      const row = data.statistics.find(
        (item) =>
          item.material === live.current.state.material &&
          item.measure === live.current.state.measure &&
          item.country === country,
      );
      setHover({
        key: "country",
        preview: {
          kind: "country",
          country,
          material: live.current.state.material,
          measure: live.current.state.measure,
          row,
        },
        ...position(event.clientX, event.clientY),
      });
    };
    const pointerEnter = () => {
      dismissed.current = false;
    };
    const pointerLeave = () => {
      dismissed.current = false;
      setHover(null);
    };
    const click = (event: MouseEvent) => {
      if (
        live.current.route ||
        Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5
      )
        return;
      const country = raycast(event);
      if (country) live.current.onCountry(country);
      setHover(null);
    };
    const centerCountry = () => {
      const direction = camera.position.clone().normalize();
      const lon = (Math.atan2(-direction.z, direction.x) * 180) / Math.PI;
      const lat = (Math.asin(direction.y) * 180) / Math.PI;
      return countryAt(lat, lon);
    };
    const showCenterCountry = () => {
      if (live.current.route || dismissed.current) return;
      const country = centerCountry();
      if (!country) return;
      const row = data.statistics.find(
        (item) =>
          item.material === live.current.state.material &&
          item.measure === live.current.state.measure &&
          item.country === country,
      );
      const viewport = layout(live.current.state.view === "both")[0];
      setHover({
        key: "country",
        preview: {
          kind: "country",
          country,
          material: live.current.state.material,
          measure: live.current.state.measure,
          row,
        },
        x: viewport.x + viewport.width / 2,
        y: Math.max(105, viewport.y + viewport.height / 2),
      });
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHover(null);
        return;
      }
      if (event.key === "Enter") {
        if (live.current.route) return;
        const country = centerCountry();
        if (country) live.current.onCountry(country);
        return;
      }
      if (
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "+",
          "-",
          "Home",
        ].includes(event.key)
      )
        return;
      event.preventDefault();
      target = null;
      setHover(null);
      live.current.onInteract();
      if (event.key === "Home") api.current?.reset();
      else if (event.key === "+" || event.key === "-")
        api.current?.zoom(event.key === "+" ? 1 : -1);
      else {
        const spherical = new THREE.Spherical().setFromVector3(camera.position);
        spherical.theta +=
          event.key === "ArrowLeft"
            ? -0.1
            : event.key === "ArrowRight"
              ? 0.1
              : 0;
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi +
            (event.key === "ArrowUp"
              ? -0.1
              : event.key === "ArrowDown"
                ? 0.1
                : 0),
          0.1,
          Math.PI - 0.1,
        );
        camera.position.setFromSpherical(spherical);
        camera.lookAt(0, 0, 0);
        requestRender();
      }
    };
    renderer.domElement.addEventListener("pointerdown", pointerDown);
    renderer.domElement.addEventListener("pointerenter", pointerEnter);
    renderer.domElement.addEventListener("pointermove", pointerMove);
    renderer.domElement.addEventListener("pointerleave", pointerLeave);
    renderer.domElement.addEventListener("click", click);
    renderer.domElement.addEventListener("keydown", key);
    renderer.domElement.addEventListener("focus", showCenterCountry);

    api.current = {
      zoom: (direction) => {
        live.current.onInteract();
        setHover(null);
        camera.zoom = THREE.MathUtils.clamp(
          camera.zoom * (direction > 0 ? 1.2 : 1 / 1.2),
          0.8,
          2.8,
        );
        camera.updateProjectionMatrix();
        requestRender();
      },
      reset: () => {
        live.current.onInteract();
        setHover(null);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        target = (chainLayer?.center ?? routeLayer?.center ?? home).clone();
        requestRender();
      },
      focus: (lat, lon, zoomTo) => {
        target = vectorFor(lat, lon).multiplyScalar(4);
        if (zoomTo !== undefined) {
          camera.zoom = THREE.MathUtils.clamp(zoomTo, 0.8, 2.8);
          camera.updateProjectionMatrix();
        }
        requestRender();
      },
      render: requestRender,
    };
    let lastCoverage = "";
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      setFailed(true);
      setLoading(false);
    };
    const onVisibilityChange = () => {
      last = 0;
      if (!document.hidden) requestRender();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    document.addEventListener("visibilitychange", onVisibilityChange);
    const cameraDirection = new THREE.Vector3();
    const markerPosition = new THREE.Vector3();
    const prevCameraPos = new THREE.Vector3();
    const siteIndex = new Map<string, number>();
    function render(time: number) {
      frame = 0;
      if (disposed || contextLost || live.current.hidden || document.hidden) {
        last = 0;
        return;
      }
      const delta = last ? Math.min((time - last) / 1000, 0.05) : 0.016;
      const { state, sites } = live.current;
      prevCameraPos.copy(camera.position);
      const prevZoom = camera.zoom;
      if (
        route !== live.current.route ||
        (route && routeVariant !== state.variant)
      ) {
        if (routeLayer) {
          scene.remove(routeLayer.object);
          routeLayer.dispose();
        }
        route = live.current.route;
        routeVariant = state.variant;
        routeLayer = route ? createGlobeRoute(route) : undefined;
        if (routeLayer) {
          scene.add(routeLayer.object);
          camera.zoom = 1;
          target = routeLayer.center.clone();
        }
      }
      const sc = live.current.supplyChain;
      const nextChainKey = sc
        ? `${sc.mode}:${sc.chain?.technologyId ?? "global"}:${sc.stage?.id ?? "all"}:${sc.showPlants}:${sc.showArcs}:${sc.showMaritime ?? false}:${sc.selectedChokepoint ?? ""}:${sc.showHiddenChampions ?? false}:${sc.selectedChampion ?? ""}:${sc.championShockId ?? ""}:${sc.selectedFacility ?? ""}:${sc.focusCenter?.join(",") ?? ""}:${sc.facilities.map((f) => `${f.atlasKey}:${f.role}`).join(",")}:${sc.arcs.map((a) => a.atlasKey).join(",")}`
        : "";
      const nextChainStageKey = sc
        ? `${sc.mode}:${sc.chain?.technologyId ?? "global"}:${sc.stage?.id ?? "all"}:${sc.focusCenter?.join(",") ?? ""}`
        : "";
      if (nextChainKey !== lastChainKey) {
        if (chainLayer) {
          scene.remove(chainLayer.object);
          chainLayer.dispose();
          chainLayer = undefined;
        }
        lastChainKey = nextChainKey;
        const stageChanged = nextChainStageKey !== lastChainStageKey;
        lastChainStageKey = nextChainStageKey;
        if (sc) {
          chainLayer = createSupplyChainGlobeLayer(
            sc.arcs,
            sc.facilities,
            sc.accent,
            sc.selectedFacility,
            {
              showArcs: sc.showArcs,
              showPlants: sc.showPlants,
              showMaritime: sc.showMaritime,
              chokepoints: sc.chokepoints,
              selectedChokepoint: sc.selectedChokepoint,
              showHiddenChampions: sc.showHiddenChampions,
              champions: sc.champions,
              selectedChampion: sc.selectedChampion,
              championShockId: sc.championShockId,
              focusCenter: sc.focusCenter,
            },
          );
          scene.add(chainLayer.object);
          if (
            stageChanged &&
            !sc.selectedFacility &&
            !sc.selectedChokepoint &&
            !sc.selectedChampion
          ) {
            camera.zoom = 1;
            target = chainLayer.center.clone();
          }
        }
      }
      const routeAnimating = Boolean(
        routeLayer && !state.reducedMotion && animateRoute.current,
      );
      const chainAnimating = Boolean(
        chainLayer &&
          sc?.showArcs &&
          sc.arcs.length &&
          !state.reducedMotion &&
          animateRoute.current,
      );
      const autoRotating = Boolean(
        !route && !sc && state.autoRotate && !state.reducedMotion,
      );
      routeLayer?.update(delta, routeAnimating);
      chainLayer?.update(delta, chainAnimating);
      siteIndex.clear();
      sites.forEach((site, index) => siteIndex.set(site.id, index));
      controls.enableDamping = !state.reducedMotion;
      controls.autoRotate = autoRotating;
      controls.autoRotateSpeed = 0.22;
      inRender = true;
      controls.update(delta);
      inRender = false;
      if (target) {
        if (state.reducedMotion) camera.position.copy(target);
        else camera.position.lerp(target, 0.07);
        camera.position.setLength(4);
        camera.lookAt(0, 0, 0);
        if (camera.position.distanceTo(target) < 0.008) {
          camera.position.copy(target);
          target = null;
        }
      }
      oppositeCamera.position.copy(camera.position).multiplyScalar(-1);
      oppositeCamera.up.set(0, 1, 0);
      oppositeCamera.zoom = camera.zoom;
      oppositeCamera.lookAt(0, 0, 0);
      oppositeCamera.updateMatrixWorld();
      sphereMat.transparent = false;
      sphereMat.opacity = 1;
      sphereMat.depthWrite = true;
      overlayMat.opacity = sc && sc.showShading ? 0.72 : 0.45;
      atmosphere.visible = true;
      if (state.basemap !== lastStyle || (natural && sphereMat.map === null)) {
        sphereMat.map =
          state.basemap === "natural" && natural ? natural : atlas;
        sphereMat.color.set(state.basemap === "natural" ? 0xb8c6c7 : 0xcddfd7);
        sphereMat.needsUpdate = true;
        lastStyle = state.basemap;
      }
      const boundaryKey = sc
        ? `intel:${sc.mode}:${sc.showShading}:${sc.stage?.id ?? "all"}:${sc.accent}:${sc.subsegmentKey ?? ""}:${state.country ?? ""}:${sc.countryScores.size}:${sc.countryRoles?.size ?? 0}:${sc.duelCountryRoles?.size ?? 0}:${sc.duelLabels?.countryA ?? ""}:${sc.duelLabels?.countryB ?? ""}:${sc.plantCountByCountry?.size ?? 0}:${sc.focusCenter?.join(",") ?? ""}`
        : `std:${state.country ?? ""}`;
      if (boundaryKey !== lastBoundaryKey) {
        boundaryContext.clearRect(0, 0, 2048, 1024);
        world.features.forEach((feature) => {
          const countryName = canonicalCountry(feature.properties.name);
          boundaryContext.beginPath();
          boundaryPath(feature);
          if (sc && sc.showShading) {
            if (sc.mode === "duel" && sc.duelCountryRoles) {
              const duelInfo = sc.duelCountryRoles.get(countryName);
              if (duelInfo) {
                boundaryContext.save();
                boundaryContext.globalAlpha = 0.84;
                boundaryContext.fillStyle =
                  duelInfo.side === "A"
                    ? "#4cc9f0"
                    : duelInfo.side === "B"
                      ? "#f4845f"
                      : "#b388ff";
                boundaryContext.fill();
                boundaryContext.restore();
                boundaryContext.strokeStyle =
                  duelInfo.side === "A" ? "#ccf2ff" : "#ffd8cc";
                boundaryContext.lineWidth = 2.0;
                boundaryContext.stroke();
                return;
              }
            } else if (
              (sc.mode === "stress" || sc.mode === "champion-shock") &&
              sc.countryRoles
            ) {
              const roleInfo = sc.countryRoles.get(countryName);
              if (roleInfo) {
                boundaryContext.save();
                if (roleInfo.role === "disrupted") {
                  boundaryContext.globalAlpha = 0.88;
                  boundaryContext.fillStyle = "#e66f58";
                } else if (roleInfo.role === "alternative-operating") {
                  boundaryContext.globalAlpha = Math.min(
                    0.78,
                    0.34 + Math.sqrt(roleInfo.facilityCount) * 0.14,
                  );
                  boundaryContext.fillStyle = "#5ec48c";
                } else {
                  boundaryContext.globalAlpha = 0.52;
                  boundaryContext.fillStyle = "#dfb560";
                }
                boundaryContext.fill();
                boundaryContext.restore();
                boundaryContext.strokeStyle =
                  roleInfo.role === "disrupted" ? "#ffe0d6" : "#b8e6cb";
                boundaryContext.lineWidth =
                  roleInfo.role === "disrupted" ? 2.4 : 1.1;
                boundaryContext.stroke();
                return;
              }
            } else if (sc.mode === "global" && sc.plantCountByCountry) {
              const count = sc.plantCountByCountry.get(countryName) ?? 0;
              if (count > 0) {
                boundaryContext.save();
                boundaryContext.globalAlpha = Math.min(
                  0.64,
                  0.18 + Math.sqrt(count) * 0.08,
                );
                boundaryContext.fillStyle = "#6ec8b2";
                boundaryContext.fill();
                boundaryContext.restore();
              }
            } else {
              const score = sc.countryScores.get(countryName);
              if (score) {
                boundaryContext.save();
                boundaryContext.globalAlpha = Math.min(
                  0.88,
                  0.24 + 0.64 * Math.sqrt(score.sharePct / 100),
                );
                boundaryContext.fillStyle = sc.accent;
                boundaryContext.fill();
                boundaryContext.restore();
              }
            }
            if (countryName === state.country) {
              boundaryContext.save();
              boundaryContext.globalAlpha = 0.45;
              boundaryContext.fillStyle = "#dcebb0";
              boundaryContext.fill();
              boundaryContext.restore();
            }
            boundaryContext.strokeStyle =
              countryName === state.country ? "#ffffff" : "#b8c7b7";
            boundaryContext.lineWidth = countryName === state.country ? 2.4 : 0.7;
            boundaryContext.stroke();
          } else {
            if (countryName === state.country) {
              boundaryContext.fillStyle = "#dcebb0";
              boundaryContext.fill();
            }
            boundaryContext.strokeStyle = "#c4d2bc";
            boundaryContext.lineWidth = 0.8;
            boundaryContext.stroke();
          }
        });
        boundaryTexture.needsUpdate = true;
        lastBoundaryKey = boundaryKey;
      }
      const both = state.view === "both";
      const viewports = layout(both);
      viewports.forEach((viewport) => {
        configureProjection(viewport.camera, viewport.width, viewport.height);
        viewport.camera.updateMatrixWorld();
      });
      cameraDirection.copy(camera.position).normalize();
      if (route && routeLabels.current)
        placeRouteLabels(
          route,
          routeLabels.current,
          viewports,
          cameraDirection,
        );
      const points = sites.flatMap((site) => {
        markerPosition.copy(vectorFor(site.lat, site.lon));
        const near = markerPosition.dot(cameraDirection) >= 0;
        const viewport = both
          ? viewports[near ? 0 : 1]
          : near
            ? viewports[0]
            : null;
        if (!viewport) return [];
        markerPosition.multiplyScalar(1.012).project(viewport.camera);
        const x = viewport.x + (markerPosition.x * 0.5 + 0.5) * viewport.width;
        const y =
          viewport.y + (-markerPosition.y * 0.5 + 0.5) * viewport.height;
        const inView =
          x > viewport.x + 10 &&
          x < viewport.x + viewport.width - 10 &&
          y > viewport.y + 10 &&
          y < viewport.y + viewport.height - 10;
        return inView ? [{ site, x, y, viewport: viewport.id }] : [];
      });
      const groups = groupProjectedSites(points, 31, state.site);
      const buttons =
        markers.current?.querySelectorAll<HTMLButtonElement>(".mineral-marker");
      buttons?.forEach((button) => {
        button.style.display = "none";
      });
      markerGroups.current.clear();
      groups.forEach((group) => {
        const root = group.members[0];
        const index = siteIndex.get(root.id);
        const button = index === undefined ? undefined : buttons?.[index];
        if (!button || index === undefined) return;
        markerGroups.current.set(index, group.members);
        button.style.display = "block";
        button.style.transform = `translate(${group.x}px,${group.y}px)`;
        button.classList.toggle(
          "selected",
          group.members.some((site) => site.id === state.site),
        );
        button.dataset.count = String(group.members.length);
        button.dataset.viewport = group.viewport;
        button.setAttribute(
          "aria-label",
          group.members.length > 1
            ? `${group.members.length} grouped documented records at this globe scale. Open member list.`
            : `Open site ${root.name}, ${root.country}. Historical record status: ${root.historicalStatus}.`,
        );
        const glyph = button.querySelector<HTMLElement>(".site-symbol");
        if (glyph) glyph.className = `site-symbol ${siteKind(root.type)}`;
        const count = button.querySelector<HTMLElement>(".cluster-count");
        if (count)
          count.textContent =
            group.members.length > 1 ? String(group.members.length) : "";
      });
      const chainButtons =
        chainMarkers.current?.querySelectorAll<HTMLButtonElement>(
          ".chain-facility-marker",
        );
      if (chainButtons) {
        const placedTags: { x: number; y: number }[] = [];
        const facilities = sc?.showPlants ? sc.facilities : [];
        const densePins = facilities.length > 24;
        const minTagDist = densePins ? 128 : 92;
        const maxTags = densePins ? 9 : 26;
        // Two-pass ordering: place selected & stalled warning tags first so nearby regular tags yield cleanly
        const orderedIndices = Array.from(
          { length: chainButtons.length },
          (_, idx) => idx,
        ).sort((a, b) => {
          const pa = facilities[a];
          const pb = facilities[b];
          const score = (pt?: GlobeFacilityPoint) => {
            if (!pt || !sc) return 0;
            if (
              sc.selectedFacility === pt.atlasKey ||
              sc.selectedFacility === pt.facility.id
            )
              return 3;
            if (pt.role === "stalled") return 2;
            if (pt.role === "disrupted") return 1;
            return 0;
          };
          return score(pb) - score(pa);
        });
        for (const idx of orderedIndices) {
          const button = chainButtons[idx];
          const pt = facilities[idx];
          if (!pt || !sc) {
            button.style.display = "none";
            continue;
          }
          const fac = pt.facility;
          markerPosition.copy(vectorFor(fac.lat, fac.lon));
          const near = markerPosition.dot(cameraDirection) >= 0;
          const viewport = both
            ? viewports[near ? 0 : 1]
            : near
              ? viewports[0]
              : null;
          if (!viewport) {
            button.style.display = "none";
            continue;
          }
          markerPosition.multiplyScalar(1.018).project(viewport.camera);
          const x = viewport.x + (markerPosition.x * 0.5 + 0.5) * viewport.width;
          const y =
            viewport.y + (-markerPosition.y * 0.5 + 0.5) * viewport.height;
          const inView =
            x > viewport.x + 12 &&
            x < viewport.x + viewport.width - 12 &&
            y > viewport.y + 12 &&
            y < viewport.y + viewport.height - 12;
          if (!inView) {
            button.style.display = "none";
            continue;
          }
          button.style.display = "flex";
          const isSelected =
            sc.selectedFacility === pt.atlasKey ||
            sc.selectedFacility === fac.id;
          const flipLeft = x > viewport.x + viewport.width - 138;
          button.style.transform = flipLeft
            ? `translate(${x}px,${y}px) translateX(calc(-100% + 14px))`
            : `translate(${x}px,${y}px)`;
          button.classList.toggle("selected", isSelected);
          button.classList.toggle("flip-left", flipLeft);
          const label = button.querySelector<HTMLElement>(".chain-marker-tag");
          if (label) {
            const overlaps = placedTags.some(
              (p) => Math.hypot(p.x - x, p.y - y) < minTagDist,
            );
            const crowded =
              !isSelected &&
              (overlaps || (pt.role !== "stalled" && placedTags.length >= maxTags));
            label.style.display = crowded ? "none" : "inline";
            if (!crowded) placedTags.push({ x, y });
          }
        }
      }
      const maritimeButtons =
        maritimeMarkers.current?.querySelectorAll<HTMLButtonElement>(
          ".maritime-strait-marker",
        );
      if (maritimeButtons) {
        const cps = sc?.showMaritime ? (sc.chokepoints ?? []) : [];
        maritimeButtons.forEach((button, idx) => {
          const cp = cps[idx];
          if (!cp || !sc) {
            button.style.display = "none";
            return;
          }
          markerPosition.copy(vectorFor(cp.lat, cp.lon));
          const near = markerPosition.dot(cameraDirection) >= 0;
          const viewport = both
            ? viewports[near ? 0 : 1]
            : near
              ? viewports[0]
              : null;
          if (!viewport) {
            button.style.display = "none";
            return;
          }
          markerPosition.multiplyScalar(1.02).project(viewport.camera);
          const x = viewport.x + (markerPosition.x * 0.5 + 0.5) * viewport.width;
          const y =
            viewport.y + (-markerPosition.y * 0.5 + 0.5) * viewport.height;
          const inView =
            x > viewport.x + 12 &&
            x < viewport.x + viewport.width - 12 &&
            y > viewport.y + 12 &&
            y < viewport.y + viewport.height - 12;
          if (!inView) {
            button.style.display = "none";
            return;
          }
          const isSelected = sc.selectedChokepoint === cp.id;
          const flipLeft = x > viewport.x + viewport.width - 140;
          button.style.display = "flex";
          button.style.transform = flipLeft
            ? `translate(${x}px,${y}px) translateX(calc(-100% + 14px))`
            : `translate(${x}px,${y}px)`;
          button.classList.toggle("selected", isSelected);
          button.classList.toggle("flip-left", flipLeft);
        });
      }
      const championButtons =
        championMarkers.current?.querySelectorAll<HTMLButtonElement>(
          ".champion-marker",
        );
      if (championButtons) {
        const hcs = sc?.showHiddenChampions ? (sc.champions ?? []) : [];
        const placedChampTags: { x: number; y: number }[] = [];
        const orderedChamps = Array.from(
          { length: championButtons.length },
          (_, idx) => idx,
        ).sort((a, b) => {
          const ha = hcs[a];
          const hb = hcs[b];
          const rank = (h?: HiddenChampion) => {
            if (!h || !sc) return 0;
            if (sc.championShockId === h.id) return 3;
            if (sc.selectedChampion === h.id) return 2;
            return h.category === "accidental-monopolist" ? 1 : 0;
          };
          return rank(hb) - rank(ha);
        });
        for (const idx of orderedChamps) {
          const button = championButtons[idx];
          const hc = hcs[idx];
          if (!hc || !sc) {
            button.style.display = "none";
            continue;
          }
          markerPosition.copy(vectorFor(hc.lat, hc.lon));
          const near = markerPosition.dot(cameraDirection) >= 0;
          const viewport = both
            ? viewports[near ? 0 : 1]
            : near
              ? viewports[0]
              : null;
          if (!viewport) {
            button.style.display = "none";
            continue;
          }
          markerPosition.multiplyScalar(1.022).project(viewport.camera);
          const x = viewport.x + (markerPosition.x * 0.5 + 0.5) * viewport.width;
          const y =
            viewport.y + (-markerPosition.y * 0.5 + 0.5) * viewport.height;
          const inView =
            x > viewport.x + 12 &&
            x < viewport.x + viewport.width - 12 &&
            y > viewport.y + 12 &&
            y < viewport.y + viewport.height - 12;
          if (!inView) {
            button.style.display = "none";
            continue;
          }
          const isSelected = sc.selectedChampion === hc.id;
          const isShocked = sc.championShockId === hc.id;
          const flipLeft = x > viewport.x + viewport.width - 140;
          button.style.display = "flex";
          button.style.transform = flipLeft
            ? `translate(${x}px,${y}px) translateX(calc(-100% + 14px))`
            : `translate(${x}px,${y}px)`;
          button.classList.toggle("selected", isSelected);
          button.classList.toggle("shocked", isShocked);
          button.classList.toggle("flip-left", flipLeft);
          const label = button.querySelector<HTMLElement>(".champion-marker-tag");
          if (label) {
            const overlaps = placedChampTags.some(
              (p) => Math.hypot(p.x - x, p.y - y) < 108,
            );
            const hide =
              !isSelected &&
              !isShocked &&
              (overlaps || placedChampTags.length >= 10);
            label.style.display = hide ? "none" : "inline";
            if (!hide) placedChampTags.push({ x, y });
          }
        }
      }
      const coverageKey = `${groups.length}:${points.length}`;
      if (coverageKey !== lastCoverage) {
        lastCoverage = coverageKey;
        setCoverage({ symbols: groups.length, records: points.length });
      }
      renderer.setScissorTest(true);
      viewports.forEach((viewport) => {
        const bottom = container.clientHeight - viewport.y - viewport.height;
        renderer.setViewport(
          viewport.x,
          bottom,
          viewport.width,
          viewport.height,
        );
        renderer.setScissor(
          viewport.x,
          bottom,
          viewport.width,
          viewport.height,
        );
        renderer.render(scene, viewport.camera);
      });
      const cameraMoved =
        prevCameraPos.distanceToSquared(camera.position) > 1e-10 ||
        Math.abs(prevZoom - camera.zoom) > 1e-6;
      if (
        dragging ||
        target !== null ||
        cameraMoved ||
        routeAnimating ||
        chainAnimating ||
        autoRotating
      ) {
        last = time;
        requestRender();
      } else {
        last = 0;
      }
    }
    requestRender();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.removeEventListener("change", onControlsChange);
      controls.dispose();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerenter", pointerEnter);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      renderer.domElement.removeEventListener("pointerleave", pointerLeave);
      renderer.domElement.removeEventListener("click", click);
      renderer.domElement.removeEventListener("keydown", key);
      renderer.domElement.removeEventListener("focus", showCenterCountry);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        onContextLost,
      );
      sphereGeo.dispose();
      sphereMat.dispose();
      natural?.dispose();
      atlas.dispose();
      boundaryTexture.dispose();
      overlay.geometry.dispose();
      overlayMat.dispose();
      atmosphere.geometry.dispose();
      atmosphereMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      routeLayer?.dispose();
      chainLayer?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [props.world]);

  useEffect(() => {
    if (props.supplyChain?.championShockId) {
      const hc = props.supplyChain.champions?.find(
        (item) => item.id === props.supplyChain?.championShockId,
      );
      if (hc) {
        api.current?.focus(hc.lat, hc.lon, 1.55);
        return;
      }
    }
    if (props.supplyChain?.selectedChampion) {
      const hc = props.supplyChain.champions?.find(
        (item) => item.id === props.supplyChain?.selectedChampion,
      );
      if (hc) {
        api.current?.focus(hc.lat, hc.lon, 1.55);
        return;
      }
    }
    if (props.supplyChain?.selectedChokepoint) {
      const cp = props.supplyChain.chokepoints?.find(
        (item) => item.id === props.supplyChain?.selectedChokepoint,
      );
      if (cp) {
        api.current?.focus(cp.lat, cp.lon, 1.55);
        return;
      }
    }
    if (props.supplyChain?.selectedFacility) {
      const pt = props.supplyChain.facilities.find(
        (item) =>
          item.atlasKey === props.supplyChain?.selectedFacility ||
          item.facility.id === props.supplyChain?.selectedFacility,
      );
      if (pt) api.current?.focus(pt.facility.lat, pt.facility.lon, 1.55);
      return;
    }
    if (props.state.site) {
      const site = props.sites.find((item) => item.id === props.state.site);
      if (site) api.current?.focus(site.lat, site.lon);
    } else if (props.state.country && props.world) {
      const feature = props.world.features.find(
        (item) =>
          canonicalCountry(item.properties.name) === props.state.country,
      );
      if (feature) {
        const [lon, lat] = geoCentroid(feature);
        api.current?.focus(lat, lon);
      }
    }
  }, [
    props.state.site,
    props.state.country,
    props.supplyChain?.championShockId,
    props.supplyChain?.selectedChampion,
    props.supplyChain?.champions,
    props.supplyChain?.selectedChokepoint,
    props.supplyChain?.chokepoints,
    props.supplyChain?.selectedFacility,
    props.supplyChain?.facilities,
    props.world,
    props.sites,
  ]);

  useEffect(() => {
    if (props.focusPoint) {
      api.current?.focus(
        props.focusPoint.lat,
        props.focusPoint.lon,
        props.route || props.supplyChain ? 1.55 : undefined,
      );
    }
  }, [props.focusPoint, props.route, props.supplyChain]);

  useEffect(() => {
    api.current?.render();
  }, [
    props.state,
    props.sites,
    props.route,
    props.supplyChain,
    props.hidden,
    playing,
  ]);

  const hasFlowLayer = Boolean(props.route || props.supplyChain);
  const motionActive = hasFlowLayer
    ? playing && !props.state.reducedMotion
    : props.state.autoRotate;
  return (
    <div
      className={`globe-stage ${props.state.view === "both" ? "both-sides" : ""}${failed ? " globe-unavailable" : ""}`}
      data-product-route={props.route ? props.state.variant : undefined}
      data-supply-stage={props.supplyChain?.stage?.id ?? props.supplyChain?.mode}
      data-intel-mode={props.supplyChain?.mode}
      data-route-motion={
        hasFlowLayer
          ? motionActive && !failed
            ? "playing"
            : "static"
          : undefined
      }
      style={
        {
          display: props.hidden ? "none" : undefined,
          "--stage-accent": props.supplyChain?.accent,
        } as CSSProperties
      }
    >
      <div className="globe-render" ref={host}>
        {props.route && (
          <div
            className="route-endpoint-labels"
            ref={routeLabels}
            aria-hidden="true"
          >
            {props.route.stops.map((stop) => (
              <span key={stop.city}>{stop.city.split(",")[0]}</span>
            ))}
          </div>
        )}
        {props.state.view === "both" && (
          <div className="globe-hemisphere-labels" aria-hidden="true">
            <span className="globe-hemisphere-label">Near hemisphere</span>
            <span className="globe-hemisphere-label">Opposite hemisphere</span>
          </div>
        )}
        <div ref={markers} className="globe-markers">
          {props.sites.map((site, index) => (
            <button
              key={site.id}
              className="mineral-marker"
              data-site-id={site.id}
              style={{ "--mineral": props.color } as CSSProperties}
              aria-label={`Open site ${site.name}, ${site.country}`}
              aria-describedby={
                hover?.key === `marker-${index}` ? previewId : undefined
              }
              onPointerEnter={(event) => {
                dismissed.current = false;
                showMarker(index, event.clientX, event.clientY);
              }}
              onPointerMove={(event) =>
                showMarker(index, event.clientX, event.clientY)
              }
              onPointerLeave={() => {
                dismissed.current = false;
                setHover(null);
              }}
              onFocus={(event) => {
                if (dismissed.current) return;
                const rect = event.currentTarget.getBoundingClientRect();
                showMarker(
                  index,
                  rect.left + rect.width / 2,
                  rect.top + rect.height / 2,
                );
              }}
              onBlur={() => {
                dismissed.current = false;
                setHover(null);
              }}
              onClick={(event) => openMarker(index, event.currentTarget)}
            >
              <span className={`site-symbol ${siteKind(site.type)}`} />
              <span className="cluster-count" />
            </button>
          ))}
        </div>
        {props.supplyChain && props.supplyChain.showPlants && (
          <div ref={chainMarkers} className="globe-chain-markers">
            {props.supplyChain.facilities.map((pt) => {
              const fac = pt.facility;
              const isSelected =
                props.supplyChain?.selectedFacility === pt.atlasKey ||
                props.supplyChain?.selectedFacility === fac.id;
              return (
                <button
                  key={pt.atlasKey}
                  type="button"
                  className={`chain-facility-marker${isSelected ? " selected" : ""}${pt.role === "stalled" ? " stalled" : ""}${pt.role === "disrupted" ? " disrupted" : ""}`}
                  data-facility-id={pt.atlasKey}
                  style={
                    {
                      "--stage-accent": pt.color,
                    } as CSSProperties
                  }
                  aria-label={`${fac.company} — ${fac.name}, ${fac.city}, ${fac.country} (${pt.techShortLabel}, ${FACILITY_STATE_LABELS[fac.facilityState]}).`}
                  onPointerEnter={(event) => {
                    dismissed.current = false;
                    setHover({
                      key: `chain-fac-${pt.atlasKey}`,
                      preview: {
                        kind: "chain-facility",
                        facility: fac,
                        stageName: pt.stageName,
                        techShortLabel: pt.techShortLabel,
                      },
                      ...position(event.clientX, event.clientY),
                    });
                  }}
                  onPointerMove={(event) => {
                    if (dismissed.current) return;
                    setHover({
                      key: `chain-fac-${pt.atlasKey}`,
                      preview: {
                        kind: "chain-facility",
                        facility: fac,
                        stageName: pt.stageName,
                        techShortLabel: pt.techShortLabel,
                      },
                      ...position(event.clientX, event.clientY),
                    });
                  }}
                  onPointerLeave={() => {
                    dismissed.current = false;
                    setHover(null);
                  }}
                  onFocus={(event) => {
                    if (dismissed.current) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    setHover({
                      key: `chain-fac-${pt.atlasKey}`,
                      preview: {
                        kind: "chain-facility",
                        facility: fac,
                        stageName: pt.stageName,
                        techShortLabel: pt.techShortLabel,
                      },
                      ...position(
                        rect.left + rect.width / 2,
                        rect.top + rect.height / 2,
                      ),
                    });
                  }}
                  onBlur={() => {
                    dismissed.current = false;
                    setHover(null);
                  }}
                  onClick={() => {
                    setHover(null);
                    props.supplyChain?.onFacility(pt.atlasKey);
                  }}
                >
                  <span className="chain-marker-dot" />
                  <span className="chain-marker-tag">
                    {fac.company
                      .replace(
                        /\s*(?:Corporation|Holdings Corp\.|Inc\.|S\.A\.|SE)\b/g,
                        "",
                      )
                      .split("/")[0]
                      .split("(")[0]
                      .trim()}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {props.supplyChain &&
          props.supplyChain.showMaritime &&
          props.supplyChain.chokepoints && (
            <div ref={maritimeMarkers} className="globe-maritime-markers">
              {props.supplyChain.chokepoints.map((cp) => {
                const isSelected = props.supplyChain?.selectedChokepoint === cp.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    className={`maritime-strait-marker${isSelected ? " selected" : ""}`}
                    data-chokepoint-id={cp.id}
                    aria-pressed={isSelected}
                    aria-label={`${cp.name} maritime chokepoint (${cp.linkedArcIds.length} linked trade corridors)`}
                    onPointerEnter={(event) => {
                      dismissed.current = false;
                      setHover({
                        key: `strait-${cp.id}`,
                        preview: { kind: "maritime-strait", chokepoint: cp },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerMove={(event) => {
                      if (dismissed.current) return;
                      setHover({
                        key: `strait-${cp.id}`,
                        preview: { kind: "maritime-strait", chokepoint: cp },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerLeave={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onClick={() => {
                      setHover(null);
                      props.supplyChain?.onChokepoint?.(
                        isSelected ? null : cp.id,
                      );
                    }}
                  >
                    <span className="maritime-strait-diamond" />
                    <span className="maritime-strait-tag">{cp.shortName}</span>
                  </button>
                );
              })}
            </div>
          )}
        {props.supplyChain &&
          props.supplyChain.showHiddenChampions &&
          props.supplyChain.champions && (
            <div ref={championMarkers} className="globe-champion-markers">
              {props.supplyChain.champions.map((hc) => {
                const isSelected = props.supplyChain?.selectedChampion === hc.id;
                const isShocked = props.supplyChain?.championShockId === hc.id;
                return (
                  <button
                    key={hc.id}
                    type="button"
                    className={`champion-marker${isSelected ? " selected" : ""}${isShocked ? " shocked" : ""}`}
                    data-champion-id={hc.id}
                    aria-pressed={isSelected || isShocked}
                    aria-label={`Hidden Champion: ${hc.company} (${hc.hqCity}, ${hc.country}) — ${hc.secretChokepoint}`}
                    onPointerEnter={(event) => {
                      dismissed.current = false;
                      setHover({
                        key: `champ-${hc.id}`,
                        preview: { kind: "hidden-champion", champion: hc },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerMove={(event) => {
                      if (dismissed.current) return;
                      setHover({
                        key: `champ-${hc.id}`,
                        preview: { kind: "hidden-champion", champion: hc },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerLeave={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onClick={() => {
                      setHover(null);
                      props.supplyChain?.onChampion?.(
                        isSelected ? null : hc.id,
                      );
                    }}
                  >
                    <span className="champion-marker-diamond" />
                    <span className="champion-marker-tag">
                      {hc.company.split("(")[0].split("/")[0].trim()}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        <GeographyPreview
          id={previewId}
          preview={hover?.preview ?? null}
          x={hover?.x ?? 0}
          y={hover?.y ?? 0}
        />
        <SiteGroupPopover
          sites={openGroup?.sites ?? []}
          x={openGroup?.x ?? 0}
          y={openGroup?.y ?? 0}
          selected={props.state.site}
          onSite={selectGroupSite}
          onClose={closeGroup}
        />
        {!props.route &&
          !props.supplyChain &&
          !loading &&
          !failed &&
          props.sites.length === 0 && (
          <div className="globe-empty-sites" role="status">
            <span>
              No historical MRDS sites are included for{" "}
              {props.materialName.toLowerCase()} in this snapshot. See material
              details on the right.
            </span>
            <button
              type="button"
              onClick={() =>
                props.onPatch({
                  geoLayer: "routes",
                  country: null,
                  site: null,
                  autoRotate: false,
                })
              }
            >
              Show product route
            </button>
          </div>
        )}
        {loading && (
          <div className="globe-loading">
            <span className="loader" /> Preparing the Earth…
          </div>
        )}
        {failed && (
          <div className="empty">
            <h3>Your browser cannot display WebGL.</h3>
            <p>
              {props.route
                ? "See the same product itinerary on the flat map."
                : "The same documented geography is available in the flat map and accessible site list."}
            </p>
            <button onClick={() => props.onPatch({ view: "map" })}>
              Open world map
            </button>
          </div>
        )}
      </div>
      {!failed && (
        <div className="globe-bottom-dock">
          <div className="globe-bottom-controls-row">
            {props.supplyChain?.mode === "tech-stage" &&
              props.supplyChain.chain &&
              props.supplyChain.stage &&
              props.supplyChain.onStage && (
              <div
                className="globe-stage-hud"
                role="navigation"
                aria-label="Quick stage switch on 3D globe"
              >
                {props.supplyChain.chain.stages.map((st) => {
                  const active = st.id === props.supplyChain?.stage?.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={active ? "active" : ""}
                      aria-pressed={active}
                      style={{ "--hud-accent": st.accent } as CSSProperties}
                      onClick={() => props.supplyChain?.onStage?.(st.id)}
                    >
                      <i />
                      <span>S{st.order}</span>
                      <b>{st.shortName}</b>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="globe-controls">
              <button aria-label="Zoom out" onClick={() => api.current?.zoom(-1)}>
                <Minus size={16} />
              </button>
              <button aria-label="Zoom in" onClick={() => api.current?.zoom(1)}>
                <Plus size={16} />
              </button>
              <button
                aria-label="Reset globe"
                onClick={() => api.current?.reset()}
              >
                <RotateCcw size={15} />
              </button>
              <button
                aria-label={
                  hasFlowLayer
                    ? motionActive
                      ? "Pause route animation"
                      : "Play route animation"
                    : motionActive
                      ? "Pause rotation"
                      : "Resume rotation"
                }
                aria-pressed={motionActive}
                disabled={props.state.reducedMotion}
                onClick={() =>
                  hasFlowLayer
                    ? setPlaying(!playing)
                    : props.onPatch({ autoRotate: !props.state.autoRotate })
                }
              >
                {motionActive ? <Pause size={14} /> : <Play size={14} />}
              </button>
            </div>
          </div>
          <div className="globe-hint">
            {props.supplyChain?.mode === "duel" && props.supplyChain.duelLabels ? (
              <span className="globe-chain-legend globe-stress-legend">
                <span>
                  <i className="dot duel-a" /> {props.supplyChain.duelLabels.countryA}
                </span>
                <span>
                  <i className="dot duel-b" /> {props.supplyChain.duelLabels.countryB}
                </span>
                {props.supplyChain.showMaritime && (
                  <span>
                    <i className="dot maritime-dot" /> 6 Maritime Straits
                  </span>
                )}
              </span>
            ) : props.supplyChain?.mode === "champion-shock" ? (
              <span className="globe-chain-legend globe-stress-legend">
                <span>
                  <i className="dot disrupted" />{" "}
                  {props.supplyChain.shockSummaryLabel ??
                    "Single-Company Chokepoint"}
                </span>
                <span>
                  <i className="dot alt-pipe" /> Downstream exposed hubs
                </span>
                <span>
                  <i className="dot champion-dot" />{" "}
                  {props.supplyChain.champions?.length ?? 32} Hidden Champions
                </span>
              </span>
            ) : props.supplyChain?.mode === "stress" ? (
              <span className="globe-chain-legend globe-stress-legend">
                <span>
                  <i className="dot disrupted" />{" "}
                  {props.supplyChain.shockSummaryLabel ?? "Disrupted hub"}
                </span>
                <span>
                  <i className="dot alt-op" /> Operating ex-country
                </span>
                <span>
                  <i className="dot alt-pipe" /> Ramping / planned
                </span>
                <span>
                  <i className="dot stalled-plant" /> Stalled / paused
                </span>
                {props.supplyChain.showHiddenChampions && (
                  <span>
                    <i className="dot champion-dot" />{" "}
                    {props.supplyChain.champions?.length ?? 32} Hidden Champions
                  </span>
                )}
                {props.supplyChain.showMaritime && (
                  <span>
                    <i className="dot maritime-dot" /> 6 Maritime Straits
                  </span>
                )}
              </span>
            ) : props.supplyChain?.mode === "global" ? (
              <span className="globe-chain-legend globe-stress-legend">
                <span>
                  <i className="dot active-plant" />{" "}
                  {props.supplyChain.legendSummary ??
                    `${props.supplyChain.facilities.length} plants · ${props.supplyChain.arcs.length} corridors`}
                </span>
                <span>
                  <i className="dot stalled-plant" /> Care &amp; maint. / paused
                </span>
                {props.supplyChain.showHiddenChampions && (
                  <span>
                    <i className="dot champion-dot" />{" "}
                    {props.supplyChain.champions?.length ?? 32} Hidden Champions
                  </span>
                )}
                {props.supplyChain.showMaritime && (
                  <span>
                    <i className="dot maritime-dot" /> 6 Maritime Straits
                  </span>
                )}
              </span>
            ) : props.supplyChain ? (
              <span className="globe-chain-legend">
                <span className="globe-legend-ramp">
                  <small>0%</small>
                  <i />
                  <small>100%</small>
                </span>
                <span>
                  {props.supplyChain.activeSubsegmentLabel
                    ? `${props.supplyChain.activeSubsegmentLabel} · `
                    : ""}
                  {props.supplyChain.showHiddenChampions
                    ? `${props.supplyChain.champions?.length ?? 32} Hidden Champions ON · `
                    : ""}
                  {props.supplyChain.showMaritime
                    ? "6 Maritime Straits ON · "
                    : ""}
                  Drag to rotate · Click countries or plants
                </span>
              </span>
            ) : props.route ? (
              "Drag to rotate · Zoom to inspect stages"
            ) : (
              "Drag to rotate · Scroll to zoom · Enter selects centered country"
            )}
            {!props.route &&
              !props.supplyChain &&
              coverage.records > coverage.symbols && (
              <span>
                {coverage.symbols} symbols represent {coverage.records} records
                at this scale; numbered symbols open member lists
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
