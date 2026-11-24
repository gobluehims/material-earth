import { toMetricTons } from "./units.mjs";

const comparableQualifiers = new Set([
  "estimated",
  "reported",
  "as reported",
  "",
]);

export function compactTonnes(value) {
  if (value === null || value === undefined) return "Unavailable";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumSignificantDigits: 3,
  }).format(value);
}

/**
 * Share of the published world total represented by the three leading
 * quantified country rows. Missing and withheld rows are never inferred.
 */
export function concentrationProfile(snapshot, material, measure) {
  const series = snapshot.statistics.filter(
    (row) => row.material === material && row.measure === measure,
  );
  const world = series.find((row) => row.country === "World total");
  if (
    world?.value == null ||
    world.value <= 0 ||
    !comparableQualifiers.has(world.qualifier)
  )
    return null;
  const compatible = series
    .filter(
      (row) =>
        !["World total", "Other countries"].includes(row.country) &&
        row.value !== null &&
        row.value >= 0 &&
        row.year === world.year &&
        row.unit === world.unit &&
        row.basis === world.basis &&
        row.source === world.source &&
        comparableQualifiers.has(row.qualifier),
    )
    .sort((a, b) => b.value - a.value);
  if (compatible.length < 3) return null;
  const leaders = compatible.slice(0, 3);
  const total = leaders.reduce((sum, row) => sum + row.value, 0);
  if (total > world.value * 1.001) return null;
  return {
    share: (total / world.value) * 100,
    leaders,
    world,
    hasUnquantifiedRows: series.some(
      (row) =>
        !["World total", "Other countries"].includes(row.country) &&
        row.value === null,
    ),
  };
}

/** View model only: annual output, reserve stock and resource assessments never mix. */
export function tonnageModel(snapshot, material, measure, country) {
  const series = snapshot.statistics.filter(
    (r) => r.material === material && r.measure === measure,
  );
  const normalized = series.map((r) => ({
    ...r,
    tonnes: r.value === null ? null : toMetricTons(r.value, r.unit),
  }));
  const ranked = normalized
    .filter((r) => !["World total", "Other countries"].includes(r.country))
    .sort((a, b) => (b.tonnes ?? -1) - (a.tonnes ?? -1));
  const selected = normalized.find((r) => r.country === country);
  const bars = ranked.slice(0, 6);
  if (
    selected &&
    !bars.some((r) => r.country === country) &&
    !["World total", "Other countries"].includes(country)
  ) {
    if (bars.length === 6) bars[5] = selected;
    else bars.push(selected);
  }
  const subject = country || "World total";
  const reserves = snapshot.statistics.find(
    (r) =>
      r.material === material &&
      r.measure === "reserves" &&
      r.country === subject,
  );
  const assessments = snapshot.resourceAssessments || [];
  const stocks = [
    { category: "reserves", label: "Reserves", fact: reserves },
    {
      category: "identified",
      label: "Identified resources",
      fact: assessments.find(
        (r) =>
          r.material === material &&
          r.category === "identified" &&
          r.country === subject,
      ),
    },
    {
      category: "undiscovered",
      label: "Undiscovered estimate",
      fact: assessments.find(
        (r) =>
          r.material === material &&
          r.category === "undiscovered" &&
          r.country === subject,
      ),
    },
  ].map((r) => ({
    ...r,
    tonnes:
      r.fact?.value == null ? null : toMetricTons(r.fact.value, r.fact.unit),
  }));
  return {
    bars,
    ranked,
    selected,
    hero: country
      ? selected
      : normalized.find((r) => r.country === "World total"),
    max: Math.max(1, ...bars.map((r) => r.tonnes ?? 0)),
    stocks,
    stockMax: Math.max(1, ...stocks.map((r) => r.tonnes ?? 0)),
    sourceIds: [
      ...new Set([
        ...series.map((r) => r.source),
        ...stocks.flatMap((r) => (r.fact ? [r.fact.source] : [])),
        "resource-definitions",
      ]),
    ],
    hasSelectedOutsideTop:
      !!selected && !ranked.slice(0, 6).some((r) => r.country === country),
    concentration: concentrationProfile(snapshot, material, measure),
  };
}
