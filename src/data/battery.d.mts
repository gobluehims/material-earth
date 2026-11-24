import type { Source, Statistic } from "../types";
export interface BatteryValue {
  value: number | null;
  literal: string | null;
  status: string;
  kg: number | null;
}
export interface BatteryRow {
  id: string;
  material: string;
  component: string;
  form: string;
  source: string;
  lineageSources: string[];
  nmc811: BatteryValue;
  lfp: BatteryValue;
  deltaKg: number | null;
}
export const batteryModel: {
  id: string;
  version: string;
  reviewedAt: string;
  referencePeriod: string;
  unit: string;
  basis: string;
  status: string;
  uncertainty: string;
  formula: string;
  scope: string;
  source: Source;
};
export function normalizeCapacity(value: unknown): number;
export function batteryRows(capacity: number): BatteryRow[];
export function relativeBatteryChange(row: BatteryRow): number | null;
export function supplyProfile(
  statistics: Statistic[],
  material: string,
  measure: string,
): {
  world?: Statistic;
  countries: (Statistic & { share: number | null })[];
  leader: (Statistic & { share: number | null }) | null;
};
export function comparisonExport(
  capacity: number,
  statistics: Statistic[],
  sources: Source[],
  selection: object,
): object;
export function comparisonCsv(capacity: number): string;
