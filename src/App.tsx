import { TonnagePanel } from "./components/TonnagePanel";
import { RouteItinerary } from "./components/RouteItinerary";
import { TractionMotorExplainer } from "./components/TractionMotorExplainer";
import { RegionalRouteMap } from "./components/RegionalRouteMap";
import { CreditsDialog } from "./components/CreditsDialog";
import { AskDialog } from "./components/AskDialog";
import {
  CREATOR_NAME,
  COPYRIGHT_YEAR,
  REPO_URL,
  CONTACT_URL,
} from "./credits";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { feature } from "topojson-client";
import {
  Battery,
  Orbit,
  Cpu,
  Fan,
  Plane,
  ScanEye,
  Droplets,
  Magnet,
  Clock3,
  Search,
  BookOpen,
  Compass,
  ChevronRight,
  ArrowUpRight,
  Globe2,
  Map,
  ChartNoAxesColumn,
  Contrast,
  Share2,
  Info,
  Layers,
  SlidersHorizontal,
  X,
  Pause,
  Play,
  ArrowLeft,
  ArrowRight,
  MessageCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  data,
  materialById,
  variantById,
  countriesFor,
  measureNames,
  technologyCoverage,
} from "./data";
import { siteKind, siteKindLabel } from "./data/geography.mjs";
import { batteryModel, batteryRows } from "./data/battery.mjs";
import { isRegionalRoute, productRoutes } from "./data/routes";
import type { Exchange } from "./data/ask";
import { initialState, reducer, writeUrl } from "./state";
import type { Action, State } from "./state";
import type { Measure, View } from "./types";
import { WorldMap } from "./components/WorldMap";
import type { Countries } from "./components/WorldMap";
import { Inspector } from "./components/Inspector";
import { Statistics } from "./components/Statistics";
import { Compare } from "./components/Compare";
import {
  SearchDialog,
  Modal,
  SourceDrawer,
  UsedInDialog,
  SitesDialog,
} from "./components/Dialogs";
const Globe = lazy(() =>
  import("./components/Globe").then(({ Globe }) => ({ default: Globe })),
);
const icons: Record<string, LucideIcon> = {
  Battery,
  Orbit,
  Cpu,
  Fan,
  Plane,
  ScanEye,
  Droplets,
  Magnet,
  Clock3,
};
const batteryMaterialIds = new Set(batteryRows(1).map((row) => row.material));
const noSites: typeof data.sites = [];
const tours = [
  {
    title: "Start with a technology",
    body: "Choose a product to see a sourced example of its stages around the world.",
  },
  {
    title: "Look inside the component",
    body: "The cathode has its own material system. Select a diagram layer or a component tab to inspect it.",
  },
  {
    title: "Follow a material",
    body: "Nickel participates in charge storage in this NMC cathode. Its sites, statistics and uses are now coordinated.",
  },
  {
    title: "Explore its geography",
    body: "Country production stays at country scale. Select a country to inspect its 2025 estimate, units and source notes.",
  },
  {
    title: "Compare an alternative",
    body: "Compare NMC811 and LFP at the same capacity. Select a component or material, inspect its country context, then export the evidence.",
  },
  {
    title: "Check the evidence",
    body: "Open the source drawer to see publishers, source dates, reporting periods, reuse terms and coverage limits.",
  },
];
export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const globeVisible = state.view === "surface" || state.view === "both";
  const [globeOpened, setGlobeOpened] = useState(globeVisible);
  const urlInitialized = useRef(false);
  const restoringUrl = useRef(false);
  const [world, setWorld] = useState<Countries | null>(null);
  const [geoError, setGeoError] = useState(false);
  const [dialog, setDialog] = useState<
    null | "search" | "ask" | "sources" | "used" | "sites" | "credits" | "motor"
  >(null);
  const askTrigger = useRef<HTMLButtonElement>(null);
  const motorTrigger = useRef<HTMLButtonElement>(null);
  const motorReturnFocus = useRef<HTMLElement | null>(null);
  const materialHeading = useRef<HTMLHeadingElement>(null);
  const [focusStop, setFocusStop] = useState<{
    index: number;
    lat: number;
    lon: number;
    key: number;
  } | null>(null);
  const [askHistory, setAskHistory] = useState<Exchange[]>([]);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [searchKind, setSearchKind] = useState<
    "all" | "material" | "country" | "technology"
  >("all");
  const [searchInitial, setSearchInitial] = useState("");
  const [display, setDisplay] = useState(false);
  const [recordType, setRecordType] = useState("all");
  const [tour, setTour] = useState<number | null>(null);
  const [tourPaused, setTourPaused] = useState(false);
  const [notice, setNotice] = useState("");
  const patch = (p: Partial<State>) => dispatch({ type: "patch", patch: p });
  const { tech, variant } = variantById[state.variant];
  const m = materialById[state.material];
  const hasEarthView = ["surface", "both", "map"].includes(state.view);
  const route =
    hasEarthView && state.geoLayer === "routes"
      ? productRoutes[state.variant]
      : undefined;
  const regionalRoute = route && isRegionalRoute(route) ? route : undefined;
  const hasMaterialRelationship = variant.components
    .find((component) => component.id === state.component)
    ?.materials.some((relationship) => relationship.material === m.id);
  useEffect(() => {
    fetch("/data/world.json")
      .then((r) => {
        if (!r.ok) throw Error("geography");
        return r.json();
      })
      .then((top) =>
        setWorld(feature(top, top.objects.countries) as unknown as Countries),
      )
      .catch(() => setGeoError(true));
  }, []);
  useEffect(() => {
    if (restoringUrl.current) {
      restoringUrl.current = false;
      return;
    }
    writeUrl(state, urlInitialized.current ? "push" : "replace");
    urlInitialized.current = true;
  }, [state]);
  useEffect(() => {
    const restore = () => {
      restoringUrl.current = true;
      dispatch({ type: "restore", state: initialState() });
      setDialog((open) => (open === "motor" ? null : open));
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (window.matchMedia("(max-width: 900px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
  }, [state.view]);
  useEffect(() => {
    if (globeVisible) setGlobeOpened(true);
  }, [globeVisible]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (dialog === "motor") return;
        setSearchKind("all");
        setSearchInitial("");
        setDialog("search");
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [dialog]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 3500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  useEffect(() => {
    const comparing = state.view === "compare";
    const isBatteryStudy = comparing && state.compareMode === "battery";
    const title = isBatteryStudy
      ? "NMC811 vs LFP battery materials — Material Earth"
      : comparing
        ? "Technology and material comparisons — Material Earth"
        : route
          ? `${variant.name} routes — Material Earth`
          : `${m.name}${hasMaterialRelationship ? ` in ${tech.name}` : ""} — Material Earth`;
    const description = isBatteryStudy
      ? "Compare NMC811 and LFP at the same battery capacity, then trace the materials into sourced global production data."
      : comparing
        ? "Compare technology designs and their materials using sourced relationships and country statistics."
        : route
          ? "Explore selected product stages on an interactive globe, with linked sources for each example."
          : `Explore ${m.name}${hasMaterialRelationship ? ` in ${tech.name}` : ""}, with sourced material relationships, geographic records, and available country statistics.`;
    document.title = title;
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.setAttribute("content", description);
  }, [
    hasMaterialRelationship,
    m.name,
    state.compareMode,
    state.view,
    tech.name,
    route,
    variant.name,
  ]);
  const source = (ids: string[] = []) => {
    setSourceIds(ids);
    setDialog("sources");
  };
  const search = (kind: typeof searchKind = "all", initial = "") => {
    setSearchKind(kind);
    setSearchInitial(initial);
    setDialog("search");
  };
  const sites = useMemo(
    () =>
      data.sites.filter(
        (site) =>
          site.materials.includes(m.id) &&
          (recordType === "all" || site.type === recordType),
      ),
    [m.id, recordType],
  );
  const countryRows = useMemo(
    () => countriesFor(m.id, state.measure),
    [m.id, state.measure],
  );
  const siteKinds = useMemo(
    () => [...new Set(sites.map((site) => siteKind(site.type)))],
    [sites],
  );
  const batteryRow = batteryRows(state.batteryCapacity).find(
    (row) => row.material === state.material,
  );
  const returnBatteryComponent =
    ["separator", "electrolyte"].includes(state.batteryComponent) &&
    state.component === state.batteryComponent
      ? state.batteryComponent
      : batteryRow
        ? state.batteryComponent === "all" &&
          batteryRow.component !== "collectors"
          ? "all"
          : batteryRow.component
        : state.batteryComponent;
  const view = (v: View) => {
    patch({ view: v, autoRotate: false });
  };
  const selectProduct = (id: string) => {
    dispatch({ type: "variant", id });
    if (window.matchMedia("(max-width: 900px)").matches)
      window.scrollTo({ top: 0, behavior: "instant" });
  };
  const selectSite = (id: string) => {
    const site = data.sites.find((item) => item.id === id);
    if (site && recordType !== "all" && recordType !== site.type)
      setRecordType("all");
    dispatch({ type: "site", id });
  };
  const selectSearchResult = (...actions: Action[]) => {
    for (const action of actions) {
      if (action.type === "site") selectSite(action.id);
      else dispatch(action);
    }
    if (
      state.view === "compare" ||
      (state.view === "statistics" &&
        actions.some((action) => action.type === "site"))
    )
      view("surface");
  };
  useEffect(() => {
    setFocusStop(null);
  }, [state.variant, state.geoLayer]);
  const openMotor = (trigger?: HTMLElement | null) => {
    motorReturnFocus.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setDialog("motor");
  };
  const guide = (id: string) => {
    setDialog(null);
    if (id === "motor") {
      dispatch({ type: "variant", id: "ndfeb" });
      if (state.view === "compare" || state.view === "statistics")
        view("surface");
      openMotor();
      return;
    }
    if (id === "blade") {
      dispatch({ type: "variant", id: "cmsx4" });
      dispatch({ type: "material", id: "rhenium" });
      view("surface");
    }
    if (id === "battery")
      patch({
        view: "compare",
        compareMode: "battery",
        geoLayer: "sites",
        compareA: "nmc",
        compareB: "lfp",
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        country: null,
        site: null,
        measure: "production",
        batteryComponent: "all",
        batteryReturn: false,
        autoRotate: false,
      });
    if (id === "power") {
      dispatch({ type: "variant", id: "silicon-power" });
      patch({
        view: "compare",
        compareMode: "variants",
        compareA: "silicon-power",
        compareB: "sic-power",
        autoRotate: false,
      });
    }
    if (id === "germanium") {
      dispatch({ type: "material", id: "germanium" });
      if (state.view === "compare") view("surface");
      setDialog("used");
    }
  };
  const tourStep = (n: number) => {
    setTour(n);
    setTourPaused(false);
    setDialog(null);
    if (n === 0 || n === 1)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "lithium",
        view: "surface",
        geoLayer: n === 0 ? "routes" : "sites",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 2)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        view: "surface",
        geoLayer: "sites",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 3)
      patch({
        variant: "nmc",
        component: "cathode",
        material: "nickel",
        view: "statistics",
        measure: "production",
        country: null,
        site: null,
        tonnageOpen: false,
        autoRotate: false,
      });
    if (n === 4) guide("battery");
    if (n === 5) source([batteryModel.source.id, "mcs", "doe", "mrds"]);
  };
  const share = async () => {
    writeUrl(state);
    try {
      await navigator.clipboard.writeText(location.href);
      setNotice("Exploration link copied");
    } catch {
      setNotice(
        "Your current exploration is saved in the address bar. Copy the URL to share.",
      );
    }
  };
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Material Earth home">
          <span className="brand-orbit">
            <Orbit size={35} strokeWidth={1} />
            <i />
          </span>
          <span>Material Earth</span>
        </a>
        <nav className="primary-nav" aria-label="Primary">
          <button
            className={state.view !== "compare" ? "active" : ""}
            onClick={() => view("surface")}
          >
            Explore
          </button>
          <button
            className={state.view === "compare" ? "active" : ""}
            onClick={() =>
              state.compareMode === "battery"
                ? guide("battery")
                : view("compare")
            }
          >
            Compare
          </button>
        </nav>
        <div className="header-actions">
          <button
            ref={askTrigger}
            className="header-button ask-trigger"
            aria-label="Ask Material Earth"
            aria-haspopup="dialog"
            onClick={() => setDialog("ask")}
          >
            <MessageCircle size={17} aria-hidden="true" />
            <span>Ask</span>
          </button>
          <button
            className="search-trigger"
            aria-label="Search all records"
            onClick={() => search()}
          >
            <Search size={17} />
            <span>Search materials, technologies, places…</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="header-button"
            aria-label="Sources"
            onClick={() => source()}
          >
            <BookOpen size={17} />
            <span>Sources</span>
          </button>
          <button
            className="header-button tour-trigger"
            aria-label="Guided tour"
            onClick={() => tourStep(0)}
          >
            <Compass size={17} />
            <span>Guided tour</span>
          </button>
          <button
            className="icon-button share"
            aria-label="Share this exploration"
            onClick={share}
          >
            <Share2 size={17} />
          </button>
        </div>
      </header>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state.view === "compare"
          ? state.compareMode === "battery"
            ? "Battery comparison: NMC811 and LFP at " +
              state.batteryCapacity +
              " kilowatt-hours"
            : "Comparison view"
          : tech.name +
            ", " +
            m.name +
            ", " +
            measureNames[state.measure] +
            ", " +
            state.view +
            " view"}
      </div>
      <div
        className={`workspace ${state.view === "compare" ? "comparing" : ""}`}
      >
        <aside className="technology-rail">
          <div className="rail-label">Choose a technology</div>
          <nav className="technology-list" aria-label="Technology catalogue">
            {data.technologies.map((t) => {
              const Icon = icons[t.icon];
              const coverage = technologyCoverage(t);
              return (
                <button
                  key={t.id}
                  className={tech.id === t.id ? "active" : ""}
                  aria-pressed={tech.id === t.id}
                  onClick={() => selectProduct(t.variants[0].id)}
                >
                  <Icon size={21} strokeWidth={1.35} />
                  <span>
                    <b>{t.name}</b>
                    <small>{coverage.label}</small>
                  </span>
                  <ChevronRight size={14} />
                </button>
              );
            })}
          </nav>
          <div className="guided-nav">
            <div className="rail-label">Guided exploration</div>
            <button
              className="guided-motor-trigger"
              aria-haspopup="dialog"
              onClick={(event) => {
                motorReturnFocus.current = event.currentTarget;
                dispatch({ type: "variant", id: "ndfeb" });
                if (state.view === "compare" || state.view === "statistics")
                  view("surface");
                setDialog("motor");
              }}
            >
              <Orbit size={18} />
              Traction motor cutaway
              <span className="guided-badge">3D</span>
            </button>
            <button onClick={() => search("material")}>
              <Globe2 size={18} />
              Explore by material
              <ChevronRight size={14} />
            </button>
            <button onClick={() => search("country")}>
              <Map size={18} />
              Explore by country
              <ChevronRight size={14} />
            </button>
            <button onClick={() => guide("blade")}>
              <Fan size={18} />
              Inside a turbine blade
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("battery")}>
              <Battery size={18} />
              NMC811 vs LFP study
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("power")}>
              <Cpu size={18} />
              Si, SiC & GaN power
              <ArrowUpRight size={14} />
            </button>
            <button onClick={() => guide("germanium")}>
              <ScanEye size={18} />
              Who uses germanium?
              <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="rail-footnote">
            An interactive scientific experience.
            <br />
            Built by Astra.
          </div>
        </aside>
        <main className={`explorer${route ? " route-explorer" : ""}`}>
          <div className="mobile-tech">
            <label>
              Product
              <select
                aria-label="Product on mobile"
                value={variant.id}
                onChange={(event) => selectProduct(event.target.value)}
              >
                {data.technologies.map((t) => (
                  <optgroup key={t.id} label={t.name}>
                    {t.variants.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          {state.view !== "compare" && (
            <div className="explorer-heading">
              <div>
                <h1>
                  {route ? variant.name : "From technology. To the Earth."}
                </h1>
                {!route && (
                  <p>
                    See which materials a technology depends on, then inspect
                    the country evidence available for each one.
                  </p>
                )}
              </div>
              {!route && (
                <button
                  className="display-toggle icon-button"
                  aria-expanded={display}
                  aria-label="Display and motion settings"
                  onClick={() => setDisplay(!display)}
                >
                  <SlidersHorizontal size={18} />
                </button>
              )}
            </div>
          )}
          {!(state.view === "compare" && state.compareMode === "battery") && (
            <div className="explorer-toolbar">
              <div className="view-tabs" aria-label="Map view">
                {(
                  [
                    { id: "surface", label: "Surface", Icon: Globe2 },
                    { id: "both", label: "Both sides", Icon: Contrast },
                    { id: "map", label: "Map", Icon: Map },
                    {
                      id: "statistics",
                      label: "Statistics",
                      Icon: ChartNoAxesColumn,
                    },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    className={state.view === id ? "active" : ""}
                    aria-pressed={state.view === id}
                    onClick={() => view(id)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>
              {hasEarthView && (
                <div className="geography-layer" aria-label="Globe layer">
                  <button
                    type="button"
                    aria-pressed={state.geoLayer === "routes"}
                    onClick={() =>
                      patch({
                        geoLayer: "routes",
                        country: null,
                        site: null,
                        autoRotate: false,
                      })
                    }
                  >
                    Product routes
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.geoLayer === "sites"}
                    onClick={() =>
                      patch({ geoLayer: "sites", autoRotate: false })
                    }
                  >
                    Historical sites
                  </button>
                  {route && (
                    <button
                      type="button"
                      className="display-toggle icon-button"
                      aria-expanded={display}
                      aria-label="Display and motion settings"
                      onClick={() => setDisplay(!display)}
                    >
                      <SlidersHorizontal size={16} />
                    </button>
                  )}
                </div>
              )}
              {!route && (
                <label className="measure-select">
                  <span>Measure</span>
                  <select
                    aria-label="Data measure"
                    value={state.measure}
                    onChange={(e) =>
                      patch({
                        measure: e.target.value as Measure,
                        autoRotate: false,
                      })
                    }
                  >
                    {Object.entries(measureNames).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          {display && (
            <section className="display-settings" aria-label="Display settings">
              <label>
                Basemap
                <select
                  value={state.basemap}
                  aria-label="Basemap style"
                  onChange={(e) =>
                    patch({ basemap: e.target.value as State["basemap"] })
                  }
                >
                  <option value="natural">Blue Marble · natural</option>
                  <option value="atlas">Atlas · borders & graticule</option>
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={state.reducedMotion}
                  onChange={(e) =>
                    patch({
                      reducedMotion: e.target.checked,
                      autoRotate: false,
                    })
                  }
                />
                Reduced motion
              </label>
              <button
                className="icon-button"
                aria-label="Close display settings"
                onClick={() => setDisplay(false)}
              >
                <X size={16} />
              </button>
            </section>
          )}
          <div className="main-visual">
            {(globeVisible || globeOpened) && (
              <Suspense
                fallback={
                  globeVisible && (
                    <div className="globe-stage">
                      <div className="globe-loading" role="status">
                        <span className="loader" /> Preparing the Earth…
                      </div>
                    </div>
                  )
                }
              >
                <Globe
                  world={world}
                  sites={route ? noSites : sites}
                  route={route}
                  focusPoint={focusStop}
                  state={state}
                  color={m.color}
                  materialName={m.name}
                  onSite={(id) => dispatch({ type: "site", id })}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  onInteract={() => {
                    if (state.autoRotate) patch({ autoRotate: false });
                    setFocusStop(null);
                  }}
                  onPatch={patch}
                  hidden={!globeVisible || dialog === "motor"}
                />
              </Suspense>
            )}
            {state.view === "map" && (
              <div className="flat-map-view">
                {regionalRoute ? (
                  <RegionalRouteMap route={regionalRoute} world={world} />
                ) : (
                  <WorldMap
                    world={world}
                    sites={route ? noSites : sites}
                    route={route}
                    rows={countryRows}
                    shadeCountries={false}
                    selected={state.site}
                    country={state.country}
                    material={m.id}
                    measure={state.measure}
                    onCountry={(name) => dispatch({ type: "country", name })}
                    onSite={(id) => dispatch({ type: "site", id })}
                    color={m.color}
                  />
                )}
                <p className="map-caption">
                  {route
                    ? `${regionalRoute ? "Regional view · " : ""}Great-circle connectors between route stages`
                    : "All regions in one view · Select a country or historical site"}
                </p>
              </div>
            )}
            {state.view === "statistics" && (
              <div className="statistics-view">
                <div className="country-map-heading">
                  <h2>{m.name} around the world</h2>
                  <p>
                    Country-level {measureNames[state.measure].toLowerCase()} ·{" "}
                    {state.measure === "reserves"
                      ? "MCS 2026 stock figures"
                      : "2025 estimates"}
                  </p>
                </div>
                <WorldMap
                  world={world}
                  rows={countryRows}
                  country={state.country}
                  material={m.id}
                  measure={state.measure}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  color={m.color}
                />
                <p className="map-caption">
                  Shading shows relative country values · Unquantified countries
                  remain dark
                </p>
                <Statistics
                  material={m.id}
                  measure={state.measure}
                  country={state.country}
                  onCountry={(name) => dispatch({ type: "country", name })}
                  onSource={source}
                />
              </div>
            )}
            {state.view === "compare" && (
              <Compare
                state={state}
                world={world}
                onPatch={patch}
                onCountry={(name) => dispatch({ type: "country", name })}
                onSource={source}
              />
            )}
            {geoError && (
              <div className="empty">
                Local geography could not be loaded. Country statistics and the
                site browser remain available.
              </div>
            )}
          </div>
          {route && (
            <RouteItinerary
              route={route}
              world={world}
              motorTrigger={motorTrigger}
              activeStop={focusStop?.index ?? null}
              onSelectStop={
                globeVisible
                  ? (stop, index) =>
                      setFocusStop({
                        index,
                        lat: stop.lat,
                        lon: stop.lon,
                        key: Date.now(),
                      })
                  : undefined
              }
              onMotorExplainer={
                state.variant === "ndfeb"
                  ? () => openMotor(motorTrigger.current)
                  : undefined
              }
            >
              {regionalRoute && globeVisible && (
                <RegionalRouteMap route={regionalRoute} world={world} />
              )}
            </RouteItinerary>
          )}
          {state.view !== "compare" && !route && (
            <div className="map-legend">
              <button onClick={() => setDialog("sites")}>
                <i style={{ background: m.color }} />
                <strong>{m.name}</strong>
                <span>
                  ·{" "}
                  {state.view === "statistics"
                    ? measureNames[state.measure]
                    : "Documented sites"}
                </span>
                <Info size={15} />
              </button>
              {state.view !== "statistics" && (
                <>
                  <div
                    className="site-type-legend"
                    aria-label="Site symbol legend"
                  >
                    {siteKinds.map((kind) => (
                      <span key={kind}>
                        <i className={`site-symbol ${kind}`} />
                        {siteKindLabel[kind]}
                      </span>
                    ))}
                  </div>
                  <select
                    aria-label="Filter geographic record type"
                    value={recordType}
                    onChange={(e) => setRecordType(e.target.value)}
                  >
                    <option value="all">All record types</option>
                    <option value="mine">Historical mines</option>
                    <option value="deposit">Deposits / prospects</option>
                    <option value="occurrence">Occurrences</option>
                    <option value="processing facility">
                      Processing facilities
                    </option>
                    <option value="historical record">
                      Unclassified records
                    </option>
                  </select>
                </>
              )}
            </div>
          )}
          {hasEarthView && !route && (
            <TonnagePanel
              state={state}
              onPatch={patch}
              onCountry={(name) => dispatch({ type: "country", name })}
              onSource={source}
            />
          )}
          {state.view !== "compare" &&
            tech.id === "batteries" &&
            (state.batteryReturn && batteryMaterialIds.has(state.material) ? (
              <button
                className="battery-entry battery-return-bridge"
                onClick={() =>
                  patch({
                    view: "compare",
                    compareMode: "battery",
                    measure:
                      state.measure === "refining" ? "refining" : "production",
                    batteryComponent: returnBatteryComponent,
                    batteryReturn: false,
                    autoRotate: false,
                  })
                }
              >
                <span>
                  <strong>Return to your battery comparison</strong>
                  <small>
                    {state.batteryCapacity} kWh · {m.name} ·{" "}
                    {returnBatteryComponent} ·{" "}
                    {
                      measureNames[
                        state.measure === "refining" ? "refining" : "production"
                      ]
                    }
                    {state.country ? ` · ${state.country}` : ""}
                  </small>
                </span>
                <ArrowRight size={20} />
              </button>
            ) : (
              <button
                className="battery-entry"
                onClick={() => guide("battery")}
              >
                <span>
                  <strong>Compare NMC811 and LFP batteries</strong>
                  <small>Explore materials at the same battery capacity</small>
                </span>
                <ArrowRight size={20} />
              </button>
            ))}
        </main>
        {state.view !== "compare" && (
          <Inspector
            state={state}
            materialHeadingRef={
              state.variant === "ndfeb" ? materialHeading : undefined
            }
            onMotorExplainer={
              state.variant === "ndfeb" ? () => openMotor() : undefined
            }
            dispatch={(action) =>
              action.type === "variant"
                ? selectProduct(action.id)
                : dispatch(action)
            }
            onSource={source}
            onUsed={() => setDialog("used")}
            onSites={() => setDialog("sites")}
          />
        )}
      </div>
      <footer className="provenance-bar">
        <div>
          <Info size={15} />
          <span>
            Dated USGS releases <b>·</b> Country tables for 8 materials
          </span>
        </div>
        <button
          className="creator-credit"
          onClick={() => setDialog("credits")}
          aria-label="Open creator credits"
        >
          © {COPYRIGHT_YEAR} {CREATOR_NAME}
          <span>Credits</span>
        </button>
        {CONTACT_URL && (
          <a
            className="footer-link"
            href={CONTACT_URL}
            target="_blank"
            rel="noreferrer"
          >
            Custom builds <ArrowUpRight size={13} />
          </a>
        )}
        {REPO_URL && (
          <a
            className="footer-link"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight size={13} />
          </a>
        )}
        <button onClick={() => source(["mcs", "mrds", "earth", "ne"])}>
          View sources <ArrowUpRight size={14} />
        </button>
      </footer>
      {dialog === "credits" && (
        <CreditsDialog
          onClose={() => setDialog(null)}
          onSources={() => source()}
        />
      )}
      {dialog === "motor" && (
        <Modal
          title="Permanent-magnet traction motor"
          className="traction-motor-dialog"
          onClose={() => {
            setDialog(null);
            requestAnimationFrame(() => {
              const target =
                motorReturnFocus.current && motorReturnFocus.current.isConnected
                  ? motorReturnFocus.current
                  : motorTrigger.current;
              target?.focus({ preventScroll: true });
            });
          }}
        >
          <TractionMotorExplainer
            reducedMotion={state.reducedMotion}
            onEvidence={(component, material) => {
              setDialog(null);
              dispatch({ type: "component", id: component });
              dispatch({ type: "material", id: material });
              requestAnimationFrame(() => {
                materialHeading.current?.focus({ preventScroll: true });
                materialHeading.current?.scrollIntoView({
                  block: "nearest",
                  behavior: "instant",
                });
              });
            }}
          />
        </Modal>
      )}
      {tour !== null && (
        <section
          className={`tour-panel ${tourPaused ? "paused" : ""}`}
          aria-label="Guided tour"
        >
          <div className="tour-top">
            <span>
              <Compass size={16} />
              Guided exploration · {tour + 1} / {tours.length}
            </span>
            <button
              className="icon-button"
              aria-label="Skip guided tour"
              onClick={() => setTour(null)}
            >
              <X size={17} />
            </button>
          </div>
          {!tourPaused && (
            <>
              <h3>{tours[tour].title}</h3>
              <p>{tours[tour].body}</p>
            </>
          )}
          <div className="tour-actions">
            <button onClick={() => setTourPaused(!tourPaused)}>
              {tourPaused ? <Play size={13} /> : <Pause size={13} />}{" "}
              {tourPaused ? "Resume" : "Pause"}
            </button>
            <div>
              {tour > 0 && (
                <button
                  aria-label="Previous tour step"
                  onClick={() => tourStep(tour - 1)}
                >
                  <ArrowLeft size={15} />
                </button>
              )}
              <button
                className="primary-button"
                onClick={() =>
                  tour === 5 ? setTour(null) : tourStep(tour + 1)
                }
              >
                {tour === 5 ? "Explore freely" : "Next"}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {dialog === "search" && (
        <SearchDialog
          onSelect={selectSearchResult}
          onBatteryStudy={() => guide("battery")}
          onMotorExplainer={() => guide("motor")}
          initial={searchInitial}
          kind={searchKind}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "ask" && (
        <AskDialog
          history={askHistory}
          setHistory={setAskHistory}
          capacity={state.batteryCapacity}
          onClose={() => {
            setDialog(null);
            requestAnimationFrame(() =>
              askTrigger.current?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
      {dialog === "sources" && (
        <SourceDrawer ids={sourceIds} onClose={() => setDialog(null)} />
      )}
      {dialog === "used" && (
        <UsedInDialog
          material={m.id}
          dispatch={dispatch}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "sites" && (
        <SitesDialog
          material={m.id}
          onSite={(id) => {
            selectSite(id);
            view("surface");
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
