import { ArrowRight, ArrowUpRight, Orbit } from "lucide-react";
import { useState } from "react";
import type { ReactNode, Ref } from "react";
import { isRegionalRoute, routeLegs } from "../data/routes";
import type { ProductRoute } from "../data/routes";
import { RegionalRouteMap } from "./RegionalRouteMap";
import type { Countries } from "./WorldMap";

const routeKinds = {
  illustrative: "Illustrative sequence",
  announced: "Announced project",
  documented: "Documented supply example",
};

export function RouteItinerary({
  route,
  world,
  children,
  motorTrigger,
  activeStop,
  onSelectStop,
  onMotorExplainer,
}: {
  route: ProductRoute;
  world: Countries | null;
  children?: ReactNode;
  motorTrigger?: Ref<HTMLButtonElement>;
  activeStop?: number | null;
  onSelectStop?: (stop: ProductRoute["stops"][number], index: number) => void;
  onMotorExplainer?: () => void;
}) {
  return (
    <section className="route-itinerary" aria-label="Product itinerary">
      <div className="route-itinerary-heading">
        <div>
          <p>{routeKinds[route.kind]}</p>
          <h2>{route.title}</h2>
        </div>
        <details className="route-sources">
          <summary>Route sources</summary>
          <div>
            <p>
              {route.kind === "illustrative"
                ? "Sources identify the stages or locations used in this example. The sequence is illustrative."
                : "City anchors and great-circle connectors are schematic."}
            </p>
            {route.note && <p>{route.note}</p>}
            {route.sources.map(({ label, url }) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {label} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            ))}
          </div>
        </details>
      </div>
      <div
        className={`route-summary${children ? " route-summary-regional" : ""}`}
      >
        <ol className="route-stops">
          {route.stops.map((stop, index) => (
            <li
              key={stop.city}
              className={activeStop === index ? "active-stop" : undefined}
            >
              <span className="route-stop-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="route-stop-body">
                {onSelectStop ? (
                  <button
                    type="button"
                    className="route-stop-button"
                    aria-pressed={activeStop === index}
                    onClick={() => onSelectStop(stop, index)}
                  >
                    <strong>{stop.city}</strong>
                    <span>{stop.stage}</span>
                  </button>
                ) : (
                  <>
                    <strong>{stop.city}</strong>
                    <span>{stop.stage}</span>
                  </>
                )}
                {index === 0 &&
                  stop.city === "Ornans, France" &&
                  onMotorExplainer && (
                    <button
                      ref={motorTrigger}
                      type="button"
                      className="route-motor-trigger"
                      aria-haspopup="dialog"
                      onClick={onMotorExplainer}
                    >
                      <Orbit size={16} aria-hidden="true" />
                      See how it works
                    </button>
                  )}
              </div>
              {index + 1 < route.stops.length && (
                <ArrowRight size={13} aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>
        {children}
      </div>
      {!isRegionalRoute(route) &&
        routeLegs(route).map(({ distance }, index) =>
          distance < 0.026 ? (
            <LocalRouteDetail
              key={`${route.title}-${index}`}
              route={route}
              index={index}
              world={world}
            />
          ) : null,
        )}
    </section>
  );
}

function LocalRouteDetail({
  route,
  index,
  world,
}: {
  route: ProductRoute;
  index: number;
  world: Countries | null;
}) {
  const [open, setOpen] = useState(false);
  const stops = route.stops.slice(index, index + 2);
  const title = stops.map(({ city }) => city.split(",")[0]).join(" → ");
  return (
    <details
      className="route-local-detail"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Local detail · {title}</summary>
      {open && (
        <RegionalRouteMap
          route={{ ...route, title, stops }}
          world={world}
          stageOffset={index}
        />
      )}
    </details>
  );
}
