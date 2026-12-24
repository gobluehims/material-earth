import raw from "./snapshot.json";
import { batteryModel } from "./battery.mjs";
import { allSupplyChainSources } from "./supply-chains";
import { allIntelOverlaySources } from "./intel-overlays";
import type {
  Snapshot,
  Measure,
  Statistic,
  Technology,
  Variant,
} from "../types";
export const data = raw as unknown as Snapshot;
export const materialById = Object.fromEntries(
  data.materials.map((m) => [m.id, m]),
);
export const variantEntries = data.technologies.flatMap((t) =>
  t.variants.map((v) => ({ tech: t, variant: v })),
);
export const variantById = Object.fromEntries(
  variantEntries.map((v) => [v.variant.id, v]),
);
export const allSources = Array.from(
  new Map(
    [
      ...data.sources,
      batteryModel.source,
      ...allSupplyChainSources,
      ...allIntelOverlaySources,
    ].map((source) => [source.id, source]),
  ).values(),
);
export const sourceById = Object.fromEntries(allSources.map((s) => [s.id, s]));
export const measureNames: Record<Measure, string> = {
  production: "Mine production",
  reserves: "Reserves",
  refining: "Refinery output",
};
export function records(material: string, measure: Measure) {
  return data.statistics.filter(
    (s) => s.material === material && s.measure === measure,
  );
}
export function countriesFor(material: string, measure: Measure) {
  return records(material, measure)
    .filter((s) => !["World total", "Other countries"].includes(s.country))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
}
export function formatValue(r: Statistic | undefined) {
  if (!r || r.value === null)
    return r?.qualifier === "withheld" ? "Withheld" : "Unavailable";
  return `${r.qualifier === "greater than" ? "> " : ""}${r.value.toLocaleString("en-US")} ${r.unit}`;
}
export function useEntries(material: string) {
  return variantEntries.filter(({ variant }) =>
    variant.components.some((c) =>
      c.materials.some((r) => r.material === material),
    ),
  );
}
export const countryAliases: Readonly<Record<string, string>> = {
  "United States of America": "United States",
  "Dem. Rep. Congo": "Democratic Republic of the Congo",
  "Congo (Kinshasa)": "Democratic Republic of the Congo",
  "Congo, Democratic Republic of the": "Democratic Republic of the Congo",
  "Russian Federation": "Russia",
  "Korea, Republic of": "South Korea",
  "Korea, North": "North Korea",
  "Côte d’Ivoire": "Ivory Coast",
  "Côte d'Ivoire": "Ivory Coast",
  "Cote D'Ivoire": "Ivory Coast",
  "Czech Republic": "Czechia",
  "Republic of Serbia": "Serbia",
  "United Republic of Tanzania": "Tanzania",
  "Viet Nam": "Vietnam",
  "Lao PDR": "Laos",
};
export function canonicalCountry(name: string) {
  return Object.hasOwn(countryAliases, name) ? countryAliases[name] : name;
}

const quantitativeMaterials = new Set(
  data.statistics
    .filter((row) => row.value !== null)
    .map((row) => row.material),
);

export function technologyCoverage(technology: Technology) {
  const materials = new Set(
    technology.variants.flatMap((variant) =>
      variant.components.flatMap((component) =>
        component.materials.map((relationship) => relationship.material),
      ),
    ),
  );
  const quantified = [...materials].filter((id) =>
    quantitativeMaterials.has(id),
  ).length;
  return {
    materials: materials.size,
    quantified,
    label: quantified
      ? `${quantified} with country data`
      : "relationships only",
  };
}

export function preferredVariantSelection(
  variant: Variant,
  requestedMeasure: Measure = "production",
) {
  const candidates = variant.components.flatMap((component) =>
    component.materials.map((relationship) => ({
      component: component.id,
      material: relationship.material,
    })),
  );
  const measures = [
    ...new Set<Measure>([
      requestedMeasure,
      "production",
      "reserves",
      "refining",
    ]),
  ];
  for (const measure of measures) {
    const candidate = candidates.find(({ material }) =>
      data.statistics.some(
        (row) =>
          row.material === material &&
          row.measure === measure &&
          row.value !== null,
      ),
    );
    if (candidate) return { ...candidate, measure, quantitative: true };
  }
  return {
    component: candidates[0]?.component ?? variant.components[0]?.id ?? "",
    material: candidates[0]?.material ?? "lithium",
    measure: requestedMeasure,
    quantitative: false,
  };
}
