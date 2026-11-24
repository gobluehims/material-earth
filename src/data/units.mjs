/** Explicit mass conversion only; never converts ore, compounds or contained-element bases. */
export function toMetricTons(value, unit) {
  const factor = { t: 1, kt: 1000, kg: 0.001 }[unit];
  if (factor === undefined) throw new Error(`Unsupported mass unit: ${unit}`);
  return value === null ? null : value * factor;
}
