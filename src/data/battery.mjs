import model from "./battery-model.json" with { type: "json" };
export { model as batteryModel };

export function normalizeCapacity(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 && n <= 200 ? n : 75;
}

export function batteryRows(capacity) {
  const kwh = normalizeCapacity(capacity);
  return model.rows.map((row) => ({
    ...row,
    id: `${model.id}:${row.component}:${row.material}`,
    source: model.source.id,
    lineageSources:
      row.nmc811.literal !== null || row.lfp.literal !== null
        ? [model.source.id]
        : [model.source.id, "battery", "doe"],
    nmc811: {
      ...row.nmc811,
      kg: row.nmc811.value === null ? null : row.nmc811.value * kwh,
    },
    lfp: {
      ...row.lfp,
      kg: row.lfp.value === null ? null : row.lfp.value * kwh,
    },
    deltaKg:
      row.nmc811.value === null || row.lfp.value === null
        ? null
        : (row.lfp.value - row.nmc811.value) * kwh,
  }));
}

// Relative change is meaningful only for two quantified values and a positive,
// modeled NMC811 baseline. An absent component is not a measured zero baseline.
export function relativeBatteryChange(row) {
  if (
    row.nmc811.status !== "modeled" ||
    row.lfp.status !== "modeled" ||
    !Number.isFinite(row.nmc811.value) ||
    !Number.isFinite(row.lfp.value) ||
    row.nmc811.value <= 0 ||
    row.lfp.value < 0
  )
    return null;
  return ((row.lfp.value - row.nmc811.value) / row.nmc811.value) * 100;
}

// A share uses a compatible published world denominator, never the sum of known countries.
export function supplyProfile(statistics, material, measure) {
  const series = statistics.filter(
    (r) => r.material === material && r.measure === measure,
  );
  const world = series.find((r) => r.country === "World total");
  const countries = series
    .filter((r) => !["World total", "Other countries"].includes(r.country))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const share = (r) =>
    world &&
    world.value !== null &&
    world.value > 0 &&
    r.value !== null &&
    r.value <= world.value &&
    r.year === world.year &&
    r.unit === world.unit &&
    r.basis === world.basis &&
    r.source === world.source &&
    ["estimated", "reported", ""].includes(r.qualifier) &&
    ["estimated", "reported", ""].includes(world.qualifier)
      ? (r.value / world.value) * 100
      : null;
  return {
    world,
    countries: countries.map((r) => ({ ...r, share: share(r) })),
    leader: countries[0]
      ? { ...countries[0], share: share(countries[0]) }
      : null,
  };
}

export function comparisonExport(capacity, statistics, sources, selection) {
  const rows = batteryRows(capacity);
  const materials = new Set(rows.map((r) => r.material));
  const observations = statistics.filter(
    (r) =>
      materials.has(r.material) &&
      ["production", "refining"].includes(r.measure),
  );
  const sourceIds = new Set([
    ...rows.flatMap((r) => r.lineageSources),
    ...observations.map((r) => r.source),
  ]);
  return {
    product: "Material Earth",
    schemaVersion: 1,
    modelId: model.id,
    modelVersion: model.version,
    capacityKWh: normalizeCapacity(capacity),
    intensityUnit: model.unit,
    quantityUnit: "kg",
    referencePeriod: model.referencePeriod,
    reviewedAt: model.reviewedAt,
    status: model.status,
    basis: model.basis,
    formula: model.formula,
    uncertainty: model.uncertainty,
    scope: model.scope,
    selection,
    comparison: rows,
    supplyContext: {
      interpretation:
        "Global commodity context only; no allocation to a product, procurement risk score or supplier route. Natural graphite output excludes synthetic graphite and is not battery-grade anode supply. Unavailable refining/manufacturing coverage is not zero.",
      observations,
    },
    sources: [
      ...sources.filter((s) => sourceIds.has(s.id) && s.id !== model.source.id),
      model.source,
    ],
  };
}

export function comparisonCsv(capacity) {
  const header = [
    "material",
    "component",
    "material_form",
    "capacity_kWh",
    "NMC811_kg_per_kWh",
    "LFP_kg_per_kWh",
    "NMC811_kg",
    "LFP_kg",
    "LFP_minus_NMC811_kg",
    "NMC811_status",
    "LFP_status",
    "NMC811_source_literal",
    "LFP_source_literal",
    "model_id",
    "model_reference_period",
    "source_url",
    "source_locator",
    "uncertainty",
    "formula",
    "scope",
    "interpretation",
  ];
  const rows = batteryRows(capacity).map((r) => [
    r.material,
    r.component,
    r.form,
    normalizeCapacity(capacity),
    r.nmc811.value,
    r.lfp.value,
    r.nmc811.kg,
    r.lfp.kg,
    r.deltaKg,
    r.nmc811.status,
    r.lfp.status,
    r.nmc811.literal,
    r.lfp.literal,
    model.id,
    model.referencePeriod,
    model.source.url,
    model.source.scope,
    model.uncertainty,
    model.formula,
    model.scope,
    "Absent means absent from this component, not the entire pack. Blank numeric cells are unquantified. Non-table qualitative relationships: DOE Critical Materials Assessment 2023; source inventory in JSON export.",
  ]);
  const escape = (v) =>
    `"${String(typeof v === "number" ? Number(v.toFixed(8)) : (v ?? "")).replaceAll('"', '""')}"`;
  return [header, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
}
