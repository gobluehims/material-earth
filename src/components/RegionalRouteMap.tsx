import { useMemo } from "react";
import { geoAzimuthalEquidistant, geoCentroid, geoPath } from "d3-geo";
import type { GeoProjection } from "d3-geo";
import { routeLegs } from "../data/routes";
import type { ProductRoute } from "../data/routes";
import type { Countries } from "./WorldMap";

export function RouteMapOverlay({
  route,
  projection,
  numbered = false,
  stageOffset = 0,
}: {
  route: ProductRoute;
  projection: GeoProjection;
  numbered?: boolean;
  stageOffset?: number;
}) {
  const path = geoPath(projection);
  return (
    <g className="flat-product-route" aria-hidden="true" pointerEvents="none">
      {routeLegs(route).map(({ interpolate, distance }, index) => {
        const d =
          path({
            type: "LineString",
            coordinates: [interpolate(0), interpolate(1)],
          }) ?? "";
        const arrow = projection(interpolate(0.66));
        const next = projection(interpolate(0.7));
        const deltaX = arrow && next ? next[0] - arrow[0] : 0;
        const deltaY = arrow && next ? next[1] - arrow[1] : 0;
        const angle = (Math.atan2(deltaY, deltaX) * 180) / Math.PI;
        return (
          <g key={index}>
            <path
              d={d}
              className="flat-route-halo"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={d}
              className="flat-route-line"
              vectorEffect="non-scaling-stroke"
            />
            {arrow &&
              Math.abs(deltaX) < 100 &&
              (numbered || distance > 0.04) && (
                <path
                  d="M-7 -4L2 0L-7 4Z"
                  fill="#ffdc9c"
                  transform={`translate(${arrow[0]} ${arrow[1]}) rotate(${angle})`}
                />
              )}
          </g>
        );
      })}
      {route.stops.map((stop, index) => {
        const point = projection([stop.lon, stop.lat]);
        if (!point) return null;
        const [x, y] = point;
        return (
          <g key={stop.city}>
            <circle
              cx={x}
              cy={y}
              r={numbered ? 7.4 : 4}
              fill="#ffedbc"
              stroke="#4a3016"
              strokeWidth={1.4}
              vectorEffect="non-scaling-stroke"
            />
            {numbered && (
              <text
                x={x}
                y={y}
                fill="#241a12"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10}
                fontWeight={700}
              >
                {stageOffset + index + 1}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function RegionalRouteMap({
  route,
  world,
  stageOffset = 0,
}: {
  route: ProductRoute;
  world: Countries | null;
  stageOffset?: number;
}) {
  const { projection, land } = useMemo(() => {
    const anchors = {
      type: "MultiPoint" as const,
      coordinates: route.stops.map(({ lon, lat }) => [lon, lat]),
    };
    const [lon, lat] = geoCentroid(anchors);
    const projection = geoAzimuthalEquidistant()
      .rotate([-lon, -lat])
      .fitExtent(
        [
          [24, 19],
          [256, 113],
        ],
        anchors,
      )
      .clipExtent([
        [0, 0],
        [280, 132],
      ]);
    return { projection, land: world ? geoPath(projection)(world) : null };
  }, [route, world]);
  return (
    <svg
      className="regional-route-map"
      viewBox="0 0 280 132"
      role="img"
      aria-label={`Regional view of ${route.title}. Stage numbers match the itinerary.`}
    >
      <rect width={280} height={132} fill="#14272f" />
      {land && (
        <path
          d={land}
          fill="#30423c"
          stroke="#5e7767"
          strokeWidth={0.8}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <RouteMapOverlay
        route={route}
        projection={projection}
        numbered
        stageOffset={stageOffset}
      />
    </svg>
  );
}
