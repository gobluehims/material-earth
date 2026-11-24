export type Measure = "production" | "reserves" | "refining";
export type View = "surface" | "both" | "map" | "statistics" | "compare";
export interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  date: string;
  period: string;
  scope: string;
  license: string;
  notes: string;
}
export interface Material {
  id: string;
  name: string;
  symbol: string;
  color: string;
  kind: string;
  summary: string;
  geology: string;
  sources: string[];
  feedstocks?: string[];
}
export interface Relationship {
  material: string;
  role: string;
  status: "required" | "optional" | "manufacturing input";
  sources: string[];
}
export interface Component {
  id: string;
  name: string;
  description: string;
  materials: Relationship[];
}
export interface Variant {
  id: string;
  name: string;
  label: string;
  description: string;
  alternative: string;
  sources: string[];
  components: Component[];
}
export interface Technology {
  id: string;
  name: string;
  icon: string;
  purpose: string;
  variants: Variant[];
}
export interface Site {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country: string;
  materials: string[];
  type: string;
  historicalStatus: string;
  source: string;
  url: string;
  notes: string;
}
export interface Statistic {
  id: string;
  material: string;
  country: string;
  measure: Measure;
  value: number | null;
  qualifier: string;
  year: number;
  unit: string;
  basis: string;
  source: string;
  note: string;
}
export interface ResourceAssessment {
  id: string;
  material: string;
  country: string;
  category: "identified" | "undiscovered";
  value: number | null;
  unit: string;
  year: number;
  yearBasis: string;
  period: string;
  qualifier: string;
  basis: string;
  source: string;
  note: string;
}
export interface Snapshot {
  meta: {
    snapshotDate: string;
    revision: string;
    edition: string;
    limitations: string[];
  };
  sources: Source[];
  materials: Material[];
  technologies: Technology[];
  sites: Site[];
  statistics: Statistic[];
  resourceAssessments: ResourceAssessment[];
}
