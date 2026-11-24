import {
  canonicalCountry,
  data,
  materialById,
  preferredVariantSelection,
  variantById,
} from "./data";
import type { Measure, View } from "./types";
import { batteryRows } from "./data/battery.mjs";
const defaultVariant = data.technologies[0].variants[0];
const defaultSelection = preferredVariantSelection(defaultVariant);
export interface State {
  variant: string;
  component: string;
  material: string;
  country: string | null;
  site: string | null;
  view: View;
  geoLayer: "routes" | "sites";
  batteryReturn: boolean;
  measure: Measure;
  compareMode: "battery" | "variants" | "materials";
  batteryCapacity: number;
  batteryComponent: string;
  compareA: string;
  compareB: string;
  compareMaterialA: string;
  compareMaterialB: string;
  tonnageOpen: boolean;
  tonnageTab: "countries" | "knowledge";
  reducedMotion: boolean;
  autoRotate: boolean;
  opacity: number;
  basemap: "natural" | "atlas";
}
export function initialState(): State {
  const q = new URLSearchParams(location.search);
  const v = variantById[q.get("variant") ?? ""]?.variant ?? defaultVariant;
  const preferred = preferredVariantSelection(v);
  const c =
    v.components.find((c) => c.id === q.get("component")) ??
    v.components.find((c) => c.id === preferred.component) ??
    v.components[0];
  const requestedMaterial = q.get("material") ?? "";
  const material = Object.hasOwn(materialById, requestedMaterial)
    ? requestedMaterial
    : q.has("component")
      ? (c.materials[0]?.material ?? preferred.material)
      : preferred.material;
  const site = data.sites.find((item) => item.id === q.get("site"));
  const country = site?.country ?? q.get("country");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const requestedView =
    q.get("view") === "translucent" ? "both" : q.get("view");
  const hasExploreSelection = [
    "variant",
    "component",
    "material",
    "measure",
    "country",
    "site",
    "tonnage",
    "layer",
    "from",
  ].some((key) => q.has(key));
  const hasComparisonSelection = [
    "compareMode",
    "compareA",
    "compareB",
    "mapA",
    "mapB",
    "capacity",
    "batteryComponent",
  ].some((key) => q.has(key));
  const geoLayer =
    q.get("layer") === "routes" ||
    (q.get("layer") !== "sites" &&
      !hasExploreSelection &&
      !hasComparisonSelection &&
      !requestedView)
      ? "routes"
      : "sites";
  const requestedCompareMode = q.get("compareMode");
  const compareMode =
    requestedCompareMode === "materials" || requestedCompareMode === "variants"
      ? requestedCompareMode
      : "battery";
  const materialComparison = compareMode === "materials";
  const compareOptions = materialComparison ? materialById : variantById;
  const compareA = q.get("compareA") ?? "";
  const compareB = q.get("compareB") ?? "";
  const state: State = {
    variant: v.id,
    component: c.id,
    material:
      site && !site.materials.includes(material) ? site.materials[0] : material,
    country: country ? canonicalCountry(country) : null,
    site: site?.id ?? null,
    view: (["surface", "both", "map", "statistics", "compare"].includes(
      requestedView ?? "",
    )
      ? requestedView
      : !hasExploreSelection && hasComparisonSelection
        ? "compare"
        : "surface") as View,
    geoLayer,
    batteryReturn: q.get("from") === "battery",
    measure: (["production", "reserves", "refining"].includes(
      q.get("measure") ?? "",
    )
      ? q.get("measure")
      : preferred.measure) as Measure,
    compareMode,
    batteryCapacity: (() => {
      const value = Number(q.get("capacity"));
      return Number.isFinite(value) && value >= 1 && value <= 200 ? value : 75;
    })(),
    batteryComponent: [
      "all",
      "cathode",
      "anode",
      "collectors",
      "separator",
      "electrolyte",
    ].includes(q.get("batteryComponent") ?? "")
      ? q.get("batteryComponent")!
      : "all",
    compareA: Object.hasOwn(compareOptions, compareA)
      ? compareA
      : materialComparison
        ? "lithium"
        : "nmc",
    compareB: Object.hasOwn(compareOptions, compareB)
      ? compareB
      : materialComparison
        ? "nickel"
        : "lfp",
    compareMaterialA: q.get("mapA") ?? "",
    compareMaterialB: q.get("mapB") ?? "",
    tonnageOpen: q.get("tonnage") === "open",
    tonnageTab: q.get("tonnageTab") === "knowledge" ? "knowledge" : "countries",
    reducedMotion: reduce,
    autoRotate: geoLayer === "sites" && !reduce && !country && !site,
    opacity: 0.3,
    basemap: "natural",
  };
  if (state.view === "compare" && state.compareMode === "battery") {
    if (!q.has("material")) state.material = "nickel";
    const rows = batteryRows(state.batteryCapacity);
    const row = rows.find((r) => r.material === state.material) ?? rows[1];
    state.variant = ["iron", "phosphorus"].includes(row.material)
      ? "lfp"
      : "nmc";
    state.material = row.material;
    state.component = ["separator", "electrolyte"].includes(
      state.batteryComponent,
    )
      ? state.batteryComponent
      : row.component;
    if (!["all", "separator", "electrolyte"].includes(state.batteryComponent))
      state.batteryComponent = row.component;
    if (state.batteryComponent === "all" && row.component === "collectors")
      state.batteryComponent = "collectors";
    if (state.measure === "reserves") state.measure = "production";
  }
  return state;
}
export type Action =
  | { type: "restore"; state: State }
  | { type: "variant"; id: string }
  | { type: "component"; id: string }
  | { type: "material"; id: string }
  | { type: "country"; name: string | null }
  | { type: "site"; id: string }
  | { type: "patch"; patch: Partial<State> };
export function reducer(s: State, a: Action): State {
  if (a.type === "restore")
    return {
      ...a.state,
      reducedMotion: s.reducedMotion,
      basemap: s.basemap,
      opacity: s.opacity,
      autoRotate: false,
    };
  if (a.type === "patch") return { ...s, ...a.patch };
  if (a.type === "variant") {
    const v = variantById[a.id]?.variant;
    if (!v) return s;
    const preferred = preferredVariantSelection(v, s.measure);
    return {
      ...s,
      variant: v.id,
      view: s.view === "both" ? "both" : "surface",
      geoLayer: "routes",
      batteryReturn: false,
      component: preferred.component,
      material: preferred.material,
      measure: preferred.measure,
      country: null,
      site: null,
      tonnageOpen: preferred.quantitative ? s.tonnageOpen : false,
      autoRotate: false,
    };
  }
  if (a.type === "component") {
    const c = variantById[s.variant].variant.components.find(
      (c) => c.id === a.id,
    );
    if (!c) return s;
    return {
      ...s,
      component: c.id,
      geoLayer: "sites",
      material: c.materials[0]?.material ?? s.material,
      country: null,
      site: null,
      autoRotate: false,
    };
  }
  if (a.type === "material")
    return data.materials.some((m) => m.id === a.id)
      ? {
          ...s,
          material: a.id,
          geoLayer: "sites",
          country: null,
          site: null,
          autoRotate: false,
        }
      : s;
  if (a.type === "country")
    return {
      ...s,
      country: a.name,
      geoLayer: a.name ? "sites" : s.geoLayer,
      site: null,
      autoRotate: false,
    };
  const site = data.sites.find((x) => x.id === a.id);
  return site
    ? {
        ...s,
        site: site.id,
        geoLayer: "sites",
        country: canonicalCountry(site.country),
        material: site.materials.includes(s.material)
          ? s.material
          : site.materials[0],
        autoRotate: false,
      }
    : s;
}
export function writeUrl(s: State, mode: "replace" | "push" = "replace") {
  const q = new URLSearchParams();
  const isDefaultHome =
    s.view === "surface" &&
    s.compareMode === "battery" &&
    s.geoLayer === "routes" &&
    s.variant === defaultVariant.id &&
    s.component === defaultSelection.component &&
    s.material === defaultSelection.material &&
    s.measure === defaultSelection.measure &&
    s.batteryCapacity === 75 &&
    s.batteryComponent === "all" &&
    !s.batteryReturn &&
    !s.tonnageOpen &&
    s.tonnageTab === "countries" &&
    !s.country &&
    !s.site;

  if (!isDefaultHome) {
    q.set("view", s.view);
    if (s.geoLayer === "routes") q.set("layer", s.geoLayer);
    if (s.batteryReturn && s.view !== "compare") q.set("from", "battery");
    if (s.view === "compare" && s.compareMode === "battery") {
      if (s.material !== "nickel") q.set("material", s.material);
    } else {
      if (
        s.view !== "compare" ||
        s.variant !== defaultVariant.id ||
        s.component !== defaultSelection.component ||
        s.material !== defaultSelection.material
      ) {
        q.set("variant", s.variant);
        q.set("component", s.component);
        q.set("material", s.material);
      }
      if (s.tonnageOpen) q.set("tonnage", "open");
      if (s.tonnageTab !== "countries") q.set("tonnageTab", s.tonnageTab);
    }
    if (s.compareMode !== "battery") {
      q.set("compareMode", s.compareMode);
      q.set("compareA", s.compareA);
      q.set("compareB", s.compareB);
      if (s.compareMaterialA) q.set("mapA", s.compareMaterialA);
      if (s.compareMaterialB) q.set("mapB", s.compareMaterialB);
    }
    if (s.batteryCapacity !== 75) q.set("capacity", String(s.batteryCapacity));
    if (s.batteryComponent !== "all")
      q.set("batteryComponent", s.batteryComponent);
    if (s.measure !== "production") q.set("measure", s.measure);
    if (s.country) q.set("country", s.country);
    if (s.site) q.set("site", s.site);
  }
  const url = `${location.pathname}${q.size ? `?${q}` : ""}`;
  if (url !== `${location.pathname}${location.search}`)
    history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
}
