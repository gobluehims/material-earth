import { useEffect, useId, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath, geoGraticule10 } from "d3-geo";
import type { FeatureCollection, Feature, Geometry } from "geojson";
import type { Measure, Site, Statistic } from "../types";
import { canonicalCountry } from "../data";
import {
  countryDepthProfile,
  FACILITY_STATE_LABELS,
} from "../data/supply-chains";
import type { SupplyChainMapOverlay } from "./Globe";
import { RouteMapOverlay } from "./RegionalRouteMap";
import type { ProductRoute } from "../data/routes";
import {
  groupProjectedSites,
  siteKind,
  type ProjectedSiteGroup,
} from "../data/geography.mjs";
import {
  GeographyPreview,
  SiteGroupPopover,
  type Preview,
} from "./GeographyPreview";

export type Countries = FeatureCollection<Geometry, { name: string }>;
const EMPTY_SITES: Site[] = [];
const EMPTY_ROWS: Statistic[] = [];

function SiteGlyph({
  x,
  y,
  kind,
  color,
  selected,
  size,
}: {
  x: number;
  y: number;
  kind: ReturnType<typeof siteKind>;
  color: string;
  selected: boolean;
  size: number;
}) {
  const common = {
    fill: kind === "occurrence" ? "#10191d" : color,
    stroke: selected ? "#fff" : color,
    strokeWidth: selected ? size * 0.7 : size * 0.45,
  };
  if (kind === "deposit")
    return (
      <path
        d={`M${x} ${y - size}L${x + size} ${y}L${x} ${y + size}L${x - size} ${y}Z`}
        {...common}
      />
    );
  if (kind === "processing")
    return (
      <rect
        x={x - size}
        y={y - size}
        width={size * 2}
        height={size * 2}
        {...common}
      />
    );
  if (kind === "record")
    return (
      <path
        d={`M${x - size} ${y}H${x + size}M${x} ${y - size}V${y + size}`}
        fill="none"
        stroke={selected ? "#fff" : color}
        strokeWidth={selected ? size * 0.75 : size * 0.5}
      />
    );
  return (
    <circle
      cx={x}
      cy={y}
      r={kind === "occurrence" ? size * 1.1 : size}
      {...common}
    />
  );
}

export function WorldMap({
  world,
  sites = EMPTY_SITES,
  rows = EMPTY_ROWS,
  selected,
  country,
  onCountry,
  onSite,
  material = rows[0]?.material ?? "",
  measure = rows[0]?.measure ?? "production",
  color = "#bdd0a1",
  compact = false,
  shadeCountries = true,
  route,
  supplyChain,
}: {
  world: Countries | null;
  sites?: Site[];
  rows?: Statistic[];
  selected?: string | null;
  country?: string | null;
  onCountry: (s: string) => void;
  onSite?: (s: string) => void;
  material?: string;
  measure?: Measure;
  color?: string;
  compact?: boolean;
  shadeCountries?: boolean;
  route?: ProductRoute;
  supplyChain?: SupplyChainMapOverlay;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const stableId = useId().replaceAll(":", "");
  const dismissed = useRef(false);
  const patternId = `unknown-${stableId}`;
  const previewId = `map-preview-${stableId}`;
  const [mapScale, setMapScale] = useState(1);
  const [hover, setHover] = useState<{
    key: string;
    preview: Preview;
    x: number;
    y: number;
  } | null>(null);
  const [openGroup, setOpenGroup] = useState<{
    group: ProjectedSiteGroup;
    x: number;
    y: number;
    trigger: SVGGElement;
  } | null>(null);
  const groupTrigger = useRef<SVGGElement | null>(null);
  const closeGroup = () => {
    const trigger = groupTrigger.current;
    if (!trigger) return;
    groupTrigger.current = null;
    setOpenGroup(null);
    requestAnimationFrame(() => trigger.focus());
  };
  const selectGroupSite = (id: string) => {
    const trigger = groupTrigger.current;
    groupTrigger.current = null;
    dismissed.current = true;
    setHover(null);
    onSite?.(id);
    setOpenGroup(null);
    requestAnimationFrame(() => trigger?.focus());
  };
  const projection = useMemo(
    () =>
      geoNaturalEarth1().fitExtent(
        [
          [12, 18],
          [888, 458],
        ],
        { type: "Sphere" },
      ),
    [],
  );
  const path = geoPath(projection);
  const values = new Map(rows.map((row) => [row.country, row]));
  const max = Math.max(1, ...rows.map((row) => row.value ?? 0));
  const groups = useMemo(
    () =>
      groupProjectedSites(
        sites.flatMap((site) => {
          const point = projection([site.lon, site.lat]);
          return point
            ? [{ site, x: point[0], y: point[1], viewport: "map" }]
            : [];
        }),
        25 / mapScale,
        selected,
      ),
    [mapScale, projection, selected, sites],
  );
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const update = () => setMapScale(Math.max(0.15, element.clientWidth / 900));
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [world]);
  const position = (clientX: number, clientY: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(148, Math.min(rect.width - 148, clientX - rect.left)),
      y: Math.max(105, Math.min(rect.height - 12, clientY - rect.top - 8)),
    };
  };
  const svgPosition = (x: number, y: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return position(
      rect.left + (x / 900) * rect.width,
      rect.top + (y / 480) * rect.height,
    );
  };
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissed.current = true;
        setHover(null);
        closeGroup();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    dismissed.current = false;
    groupTrigger.current = null;
    setHover(null);
    setOpenGroup(null);
  }, [country, material, measure, rows, selected, sites]);
  if (!world) return <div className="empty">Loading local geography…</div>;
  return (
    <div className={`world-map-frame ${compact ? "compact" : ""}`} ref={frame}>
      <svg
        className={`world-map ${compact ? "compact" : ""}`}
        viewBox="0 0 900 480"
        role="group"
        aria-label={
          supplyChain
            ? `Flat world map showing ${supplyChain.stage?.name ?? "global supply-chain intelligence"} country shading and facilities.`
            : route
              ? "Flat world map showing the product route"
              : "Flat world map. Select a country or documented site."
        }
        onPointerLeave={() => {
          dismissed.current = false;
          setHover(null);
        }}
      >
        <defs>
          <pattern
            id={patternId}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0 5L5 0" stroke="#354147" strokeWidth=".5" />
          </pattern>
        </defs>
        <path
          d={path({ type: "Sphere" }) ?? ""}
          fill="#101e25"
          stroke="#304048"
        />
        <path
          d={path(geoGraticule10()) ?? ""}
          fill="none"
          stroke="#263840"
          strokeWidth=".5"
        />
        {world.features.map(
          (feature: Feature<Geometry, { name: string }>, index) => {
            const name = canonicalCountry(feature.properties?.name ?? "");
            const row = values.get(name);
            const chainScore = supplyChain?.countryScores.get(name);
            const value = shadeCountries ? row?.value : null;
            const center = path.centroid(feature);
            const show = (clientX: number, clientY: number) => {
              if (route || dismissed.current) return;
              const point = position(clientX, clientY);
              if (supplyChain) {
                if (supplyChain.mode === "duel") {
                  const role = supplyChain.duelCountryRoles?.get(name);
                  setHover({
                    key: `intel-country-${name}`,
                    preview: {
                      kind: "intel-country",
                      country: name,
                      eyebrow: `Economy Duel · ${supplyChain.duelLabels?.countryA ?? "A"} vs. ${supplyChain.duelLabels?.countryB ?? "B"}`,
                      summary: role
                        ? role.label
                        : "Outside compared economies.",
                      plantCount: role?.facilityCount ?? 0,
                    },
                    ...point,
                  });
                  return;
                }
                if (
                  supplyChain.mode === "stress" ||
                  supplyChain.mode === "champion-shock"
                ) {
                  const role = supplyChain.countryRoles?.get(name);
                  setHover({
                    key: `intel-country-${name}`,
                    preview: {
                      kind: "intel-country",
                      country: name,
                      eyebrow:
                        supplyChain.mode === "champion-shock"
                          ? "Single-Company Shock Cascade"
                          : "Chokepoint stress-test",
                      summary: role
                        ? role.label
                        : "Outside disrupted hub and mapped operating alternatives.",
                      plantCount: role?.facilityCount ?? 0,
                    },
                    ...point,
                  });
                  return;
                }
                if (supplyChain.mode === "global") {
                  const count = supplyChain.plantCountByCountry?.get(name) ?? 0;
                  setHover({
                    key: `intel-country-${name}`,
                    preview: {
                      kind: "intel-country",
                      country: name,
                      eyebrow: "Global 12-technology atlas",
                      summary:
                        count > 0
                          ? `Verified infrastructure across 12 technologies.`
                          : `Select to inspect ${name}.`,
                      plantCount: count,
                    },
                    ...point,
                  });
                  return;
                }
                if (supplyChain.chain && supplyChain.stage) {
                  const depth = countryDepthProfile(supplyChain.chain, name);
                  setHover({
                    key: `chain-country-${name}`,
                    preview: {
                      kind: "chain-country",
                      country: name,
                      stageName: supplyChain.stage.name,
                      score: chainScore,
                      furthestStageLabel: depth?.furthestStageLabel,
                    },
                    ...point,
                  });
                  return;
                }
              }
              setHover({
                key: `country-${name}`,
                preview: {
                  kind: "country",
                  country: name,
                  material,
                  measure,
                  row,
                },
                ...point,
              });
            };
            const stressRole = supplyChain?.countryRoles?.get(name);
            const duelRole = supplyChain?.duelCountryRoles?.get(name);
            const globalCount = supplyChain?.plantCountByCountry?.get(name) ?? 0;
            const fillColor = supplyChain
              ? !supplyChain.showShading
                ? name === country
                  ? supplyChain.accent
                  : "#263a3e"
                : supplyChain.mode === "duel" && duelRole
                  ? duelRole.side === "A"
                    ? "#4cc9f0"
                    : duelRole.side === "B"
                      ? "#f4845f"
                      : "#b388ff"
                  : (supplyChain.mode === "stress" ||
                        supplyChain.mode === "champion-shock") &&
                      stressRole
                    ? stressRole.role === "disrupted"
                      ? "#e66f58"
                      : stressRole.role === "alternative-operating"
                        ? "#5ec48c"
                        : "#dfb560"
                  : supplyChain.mode === "global" && globalCount > 0
                    ? "#4a897d"
                    : chainScore
                      ? supplyChain.accent
                      : name === country
                        ? supplyChain.accent
                        : "#263a3e"
              : name === country
                ? color
                : value != null
                  ? color
                  : "#263a3e";
            const fillOp = supplyChain
              ? !supplyChain.showShading
                ? name === country
                  ? 0.6
                  : 0.75
                : supplyChain.mode === "duel" && duelRole
                  ? 0.86
                  : (supplyChain.mode === "stress" ||
                        supplyChain.mode === "champion-shock") &&
                      stressRole
                    ? stressRole.role === "disrupted"
                      ? 0.9
                      : stressRole.role === "alternative-operating"
                        ? Math.min(0.84, 0.36 + Math.sqrt(stressRole.facilityCount) * 0.14)
                        : 0.55
                  : supplyChain.mode === "global" && globalCount > 0
                    ? Math.min(0.88, 0.45 + Math.sqrt(globalCount) * 0.08)
                    : chainScore
                      ? Math.min(
                          0.95,
                          0.26 + 0.68 * Math.sqrt(chainScore.sharePct / 100),
                        )
                      : name === country
                        ? 0.6
                        : 0.75
              : name === country
                ? 1
                : value != null
                  ? 0.22 + 0.78 * Math.sqrt(value / max)
                  : 0.75;
            return (
              <path
                key={feature.id ?? index}
                d={path(feature) ?? ""}
                fill={fillColor}
                fillOpacity={fillOp}
                stroke={name === country ? "#fff" : "#536366"}
                strokeWidth={name === country ? 1.8 : 0.5}
                tabIndex={compact || route ? -1 : 0}
                role={route ? undefined : "button"}
                aria-label={
                  route
                    ? undefined
                    : supplyChain
                      ? `${name}. ${chainScore ? `${chainScore.display} (${chainScore.subsegmentLabel})` : "No top-country share reported at this stage"}. Select country.`
                      : `${name}. ${row ? formatMapRow(row) : `No reviewed ${measure} record`}. Select country.`
                }
                aria-describedby={
                  hover?.key ===
                  (supplyChain ? `chain-country-${name}` : `country-${name}`)
                    ? previewId
                    : undefined
                }
                onPointerEnter={(event) => {
                  dismissed.current = false;
                  show(event.clientX, event.clientY);
                }}
                onPointerMove={(event) => show(event.clientX, event.clientY)}
                onFocus={() => {
                  if (route || dismissed.current) return;
                  const point = Number.isFinite(center[0])
                    ? svgPosition(center[0], center[1])
                    : { x: 150, y: 110 };
                  if (supplyChain && supplyChain.chain && supplyChain.stage) {
                    const depth = countryDepthProfile(supplyChain.chain, name);
                    setHover({
                      key: `chain-country-${name}`,
                      preview: {
                        kind: "chain-country",
                        country: name,
                        stageName: supplyChain.stage.name,
                        score: chainScore,
                        furthestStageLabel: depth?.furthestStageLabel,
                      },
                      ...point,
                    });
                    return;
                  }
                  setHover({
                    key: `country-${name}`,
                    preview: {
                      kind: "country",
                      country: name,
                      material,
                      measure,
                      row,
                    },
                    ...point,
                  });
                }}
                onBlur={() => {
                  dismissed.current = false;
                  setHover(null);
                }}
                onClick={() => {
                  if (route) return;
                  groupTrigger.current = null;
                  setOpenGroup(null);
                  onCountry(name);
                }}
                onKeyDown={(event) => {
                  if (!route && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    onCountry(name);
                  }
                }}
              />
            );
          },
        )}
        {route && <RouteMapOverlay route={route} projection={projection} />}
        {supplyChain && (
          <g className="map-supply-chain-overlay">
            {supplyChain.showArcs &&
              supplyChain.arcs.map((entry) => {
                const { arc } = entry;
                const d = path({
                  type: "LineString",
                  coordinates: [
                    [arc.fromLon, arc.fromLat],
                    [arc.toLon, arc.toLat],
                  ],
                });
                if (!d) return null;
                return (
                  <path
                    key={entry.atlasKey}
                    d={d}
                    fill="none"
                    stroke={entry.color || supplyChain.accent}
                    strokeWidth={arc.kind === "documented" ? 1.8 : 1.3}
                    strokeDasharray={arc.kind === "corridor" ? "5 4" : undefined}
                    strokeOpacity={supplyChain.arcs.length > 20 ? 0.55 : 0.85}
                  />
                );
              })}
            {supplyChain.showPlants &&
              supplyChain.facilities.map((pt) => {
                const fac = pt.facility;
                const coords = projection([fac.lon, fac.lat]);
                if (!coords) return null;
                const isSelected =
                  supplyChain.selectedFacility === pt.atlasKey ||
                  supplyChain.selectedFacility === fac.id;
                const isStalled = pt.role === "stalled";
                const r = (isSelected ? 6 : 4) / mapScale;
                return (
                  <g
                    key={pt.atlasKey}
                    tabIndex={0}
                    role="button"
                    className={`map-chain-facility${isSelected ? " selected" : ""}${isStalled ? " stalled" : ""}`}
                    aria-label={`${fac.company} — ${fac.name}, ${fac.city}, ${fac.country}. ${FACILITY_STATE_LABELS[fac.facilityState]}.`}
                    onPointerEnter={(event) => {
                      dismissed.current = false;
                      setHover({
                        key: `chain-fac-${pt.atlasKey}`,
                        preview: {
                          kind: "chain-facility",
                          facility: fac,
                          stageName: pt.stageName,
                          techShortLabel: pt.techShortLabel,
                        },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerMove={(event) => {
                      if (dismissed.current) return;
                      setHover({
                        key: `chain-fac-${pt.atlasKey}`,
                        preview: {
                          kind: "chain-facility",
                          facility: fac,
                          stageName: pt.stageName,
                          techShortLabel: pt.techShortLabel,
                        },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerLeave={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onFocus={() => {
                      if (dismissed.current) return;
                      setHover({
                        key: `chain-fac-${pt.atlasKey}`,
                        preview: {
                          kind: "chain-facility",
                          facility: fac,
                          stageName: pt.stageName,
                          techShortLabel: pt.techShortLabel,
                        },
                        ...svgPosition(coords[0], coords[1]),
                      });
                    }}
                    onBlur={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onClick={() => supplyChain.onFacility(pt.atlasKey)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        supplyChain.onFacility(pt.atlasKey);
                      }
                    }}
                  >
                    <circle
                      cx={coords[0]}
                      cy={coords[1]}
                      r={11 / mapScale}
                      fill="transparent"
                    />
                    {isStalled ? (
                      <path
                        d={`M${coords[0]} ${coords[1] - r * 1.3}L${coords[0] + r * 1.3} ${coords[1]}L${coords[0]} ${coords[1] + r * 1.3}L${coords[0] - r * 1.3} ${coords[1]}Z`}
                        fill="#161b1e"
                        stroke={isSelected ? "#ffe49e" : "#ff846b"}
                        strokeWidth={2 / mapScale}
                      />
                    ) : (
                      <circle
                        cx={coords[0]}
                        cy={coords[1]}
                        r={r}
                        fill={isSelected ? "#ffe49e" : pt.color}
                        stroke={isSelected ? "#ffffff" : "#0b1419"}
                        strokeWidth={(isSelected ? 2.2 : 1.3) / mapScale}
                      />
                    )}
                  </g>
                );
              })}
            {supplyChain.showHiddenChampions &&
              supplyChain.champions?.map((hc) => {
                const coords = projection([hc.lon, hc.lat]);
                if (!coords) return null;
                const isSelected = supplyChain.selectedChampion === hc.id;
                const isShocked = supplyChain.championShockId === hc.id;
                const r = (isSelected || isShocked ? 7 : 5) / mapScale;
                return (
                  <g
                    key={hc.id}
                    tabIndex={0}
                    role="button"
                    className={`map-champion-pin${isSelected ? " selected" : ""}${isShocked ? " shocked" : ""}`}
                    aria-label={`Hidden Champion: ${hc.company} (${hc.hqCity}, ${hc.country})`}
                    onPointerEnter={(event) => {
                      dismissed.current = false;
                      setHover({
                        key: `champ-${hc.id}`,
                        preview: { kind: "hidden-champion", champion: hc },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerMove={(event) => {
                      if (dismissed.current) return;
                      setHover({
                        key: `champ-${hc.id}`,
                        preview: { kind: "hidden-champion", champion: hc },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerLeave={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onClick={() =>
                      supplyChain.onChampion?.(isSelected ? null : hc.id)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        supplyChain.onChampion?.(isSelected ? null : hc.id);
                      }
                    }}
                  >
                    <circle
                      cx={coords[0]}
                      cy={coords[1]}
                      r={12 / mapScale}
                      fill="transparent"
                    />
                    <path
                      d={`M${coords[0]} ${coords[1] - r}L${coords[0] + r} ${coords[1]}L${coords[0]} ${coords[1] + r}L${coords[0] - r} ${coords[1]}Z`}
                      fill={isShocked ? "#ff5e57" : "#f6c954"}
                      stroke={isSelected || isShocked ? "#ffffff" : "#12181c"}
                      strokeWidth={1.3 / mapScale}
                    />
                  </g>
                );
              })}
            {supplyChain.showMaritime &&
              supplyChain.chokepoints?.map((cp) => {
                const coords = projection([cp.lon, cp.lat]);
                if (!coords) return null;
                const isSelected = supplyChain.selectedChokepoint === cp.id;
                const r = (isSelected ? 7.5 : 5.5) / mapScale;
                return (
                  <g
                    key={cp.id}
                    tabIndex={0}
                    role="button"
                    className={`map-maritime-strait${isSelected ? " selected" : ""}`}
                    aria-label={`${cp.name} maritime chokepoint (${cp.linkedArcIds.length} corridors)`}
                    onPointerEnter={(event) => {
                      dismissed.current = false;
                      setHover({
                        key: `strait-${cp.id}`,
                        preview: { kind: "maritime-strait", chokepoint: cp },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerMove={(event) => {
                      if (dismissed.current) return;
                      setHover({
                        key: `strait-${cp.id}`,
                        preview: { kind: "maritime-strait", chokepoint: cp },
                        ...position(event.clientX, event.clientY),
                      });
                    }}
                    onPointerLeave={() => {
                      dismissed.current = false;
                      setHover(null);
                    }}
                    onClick={() =>
                      supplyChain.onChokepoint?.(isSelected ? null : cp.id)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        supplyChain.onChokepoint?.(isSelected ? null : cp.id);
                      }
                    }}
                  >
                    <circle
                      cx={coords[0]}
                      cy={coords[1]}
                      r={13 / mapScale}
                      fill="transparent"
                    />
                    <circle
                      cx={coords[0]}
                      cy={coords[1]}
                      r={r * 1.45}
                      fill="none"
                      stroke={isSelected ? "#ffe49e" : "#4fd1e8"}
                      strokeWidth={1.4 / mapScale}
                      strokeOpacity={0.78}
                    />
                    <path
                      d={`M${coords[0]} ${coords[1] - r}L${coords[0] + r} ${coords[1]}L${coords[0]} ${coords[1] + r}L${coords[0] - r} ${coords[1]}Z`}
                      fill={isSelected ? "#ffe49e" : "#4fd1e8"}
                      stroke="#081217"
                      strokeWidth={1.2 / mapScale}
                    />
                  </g>
                );
              })}
          </g>
        )}
        {groups.map((group) => {
          const first = group.members[0];
          const isSelected = group.members.some((site) => site.id === selected);
          const show = (clientX: number, clientY: number) => {
            if (dismissed.current) return;
            const point = position(clientX, clientY);
            setHover({
              key: `site-${group.key}`,
              preview: { kind: "site", sites: group.members },
              ...point,
            });
          };
          const open = (trigger: SVGGElement) => {
            if (group.members.length === 1) onSite?.(first.id);
            else {
              const point = svgPosition(group.x, group.y);
              groupTrigger.current = trigger;
              setOpenGroup({ group, trigger, ...point });
            }
          };
          return (
            <g
              key={group.key}
              tabIndex={0}
              role="button"
              aria-label={
                group.members.length > 1
                  ? `${group.members.length} grouped documented records at this map scale. Open member list.`
                  : `Open site ${first.name}, ${first.country}. Historical record status: ${first.historicalStatus}.`
              }
              aria-describedby={
                hover?.key === `site-${group.key}` ? previewId : undefined
              }
              className={`map-site ${isSelected ? "selected" : ""}`}
              onPointerEnter={(event) => {
                dismissed.current = false;
                show(event.clientX, event.clientY);
              }}
              onPointerMove={(event) => show(event.clientX, event.clientY)}
              onFocus={() => {
                if (dismissed.current) return;
                const point = svgPosition(group.x, group.y);
                setHover({
                  key: `site-${group.key}`,
                  preview: { kind: "site", sites: group.members },
                  ...point,
                });
              }}
              onBlur={() => {
                dismissed.current = false;
                setHover(null);
              }}
              onClick={(event) => open(event.currentTarget)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  open(event.currentTarget);
                }
              }}
            >
              <circle
                cx={group.x}
                cy={group.y}
                r={12 / mapScale}
                fill="transparent"
              />
              {group.members.length > 1 ? (
                <g className="map-site-cluster">
                  <circle
                    cx={group.x}
                    cy={group.y}
                    r={7 / mapScale}
                    fill="#10191d"
                    stroke={color}
                    strokeWidth={1.2 / mapScale}
                  />
                  <text
                    x={group.x}
                    y={group.y + 3 / mapScale}
                    textAnchor="middle"
                    fontSize={9 / mapScale}
                  >
                    {group.members.length}
                  </text>
                </g>
              ) : (
                <SiteGlyph
                  x={group.x}
                  y={group.y}
                  kind={siteKind(first.type)}
                  color={color}
                  selected={isSelected}
                  size={3 / mapScale}
                />
              )}
            </g>
          );
        })}
      </svg>
      <GeographyPreview
        id={previewId}
        preview={hover?.preview ?? null}
        x={hover?.x ?? 0}
        y={hover?.y ?? 0}
      />
      <SiteGroupPopover
        sites={openGroup?.group.members ?? []}
        x={openGroup?.x ?? 0}
        y={openGroup?.y ?? 0}
        selected={selected}
        onSite={selectGroupSite}
        onClose={closeGroup}
      />
    </div>
  );
}

function formatMapRow(row: Statistic) {
  if (row.value === null)
    return row.qualifier === "withheld"
      ? "Value withheld"
      : "Value unavailable";
  return `${row.value.toLocaleString("en-US")} ${row.unit}, ${row.year}`;
}
