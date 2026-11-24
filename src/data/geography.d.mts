import type { Site } from "../types";

export interface ProjectedSite {
  site: Site;
  x: number;
  y: number;
  viewport: string;
}

export interface ProjectedSiteGroup {
  key: string;
  viewport: string;
  x: number;
  y: number;
  members: Site[];
}

export function groupProjectedSites(
  points: ProjectedSite[],
  radius?: number,
  selectedId?: string | null,
): ProjectedSiteGroup[];

export type SiteKind =
  "mine" | "deposit" | "occurrence" | "processing" | "record";
export function siteKind(type: string): SiteKind;
export const siteKindLabel: Record<SiteKind, string>;
