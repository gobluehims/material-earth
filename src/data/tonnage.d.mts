import type {
  Snapshot,
  Statistic,
  ResourceAssessment,
  Measure,
} from "../types";
type Bar = Statistic & { tonnes: number | null };
type Stock = {
  category: string;
  label: string;
  fact: Statistic | ResourceAssessment | undefined;
  tonnes: number | null;
};
export function compactTonnes(value: number | null | undefined): string;
export function concentrationProfile(
  snapshot: Snapshot,
  material: string,
  measure: Measure,
): {
  share: number;
  leaders: Statistic[];
  world: Statistic;
  hasUnquantifiedRows: boolean;
} | null;
export function tonnageModel(
  snapshot: Snapshot,
  material: string,
  measure: Measure,
  country: string | null,
): {
  bars: Bar[];
  ranked: Bar[];
  selected: Bar | undefined;
  hero: Bar | undefined;
  max: number;
  stocks: Stock[];
  stockMax: number;
  sourceIds: string[];
  hasSelectedOutsideTop: boolean;
  concentration: ReturnType<typeof concentrationProfile>;
};
