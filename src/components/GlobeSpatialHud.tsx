import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  Anchor,
  ChartNoAxesColumn,
  Compass,
  Contrast,
  Crown,
  Globe2,
  GraduationCap,
  Layers,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Route as RouteIcon,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import {
  DUAL_SHOCK_PRESETS,
  HIDDEN_CHAMPIONS,
  hiddenChampionById,
  MARITIME_CHOKEPOINTS,
} from "../data/intel-overlays";
import { supplyChains } from "../data/supply-chains";
import {
  facilityStateCounts,
  resolveStressTestInput,
  STRESS_TEST_PRESETS,
} from "../data/supply-chains/atlas";
import { guidedIntelBriefings } from "../data/supply-chains/briefings";
import type { State } from "../state";
import type { View } from "../types";

export function GlobeSpatialHud({
  state,
  kicker,
  title,
  subtitle,
  techName,
  cinemaMode,
  briefingsOpen,
  openPopover,
  onOpenPopover,
  onPatch,
  onView,
  onToggleBriefings,
  onToggleCinema,
}: {
  state: State;
  kicker: string;
  title: string;
  subtitle: string;
  techName: string;
  cinemaMode: boolean;
  briefingsOpen: boolean;
  openPopover: null | "layers" | "shock";
  onOpenPopover: (next: null | "layers" | "shock") => void;
  onPatch: (patch: Partial<State>) => void;
  onView: (view: View) => void;
  onToggleBriefings: () => void;
  onToggleCinema: () => void;
}) {
  const hudRef = useRef<HTMLDivElement>(null);
  const counts = facilityStateCounts();
  const totalTechs = supplyChains.length;
  const totalBriefings = guidedIntelBriefings().length;
  const activeStress = resolveStressTestInput(state.intelShock);
  const activeStressB = resolveStressTestInput(state.dualShockB);
  const activeChampShock = hiddenChampionById(state.championShockId);
  const isGlobal = state.intelScope === "global";

  const activeLayerCount =
    Number(state.showShading) +
    Number(state.showPlants) +
    Number(state.showArcs) +
    Number(state.showHiddenChampions) +
    Number(state.showMaritime) +
    Number(Boolean(state.intelShock || state.championShockId)) +
    Number(state.intelDeck === "duel") +
    Number(state.showSitesOverlay) +
    Number(state.showRouteOverlay);

  const shockLabel = activeChampShock
    ? `${activeChampShock.company.split("(")[0].trim()} Shock`
    : activeStress && activeStressB
      ? `${activeStress.country} + ${activeStressB.country}`
      : activeStress
        ? activeStress.preset
          ? activeStress.preset.shortLabel
          : `${activeStress.country} shock`
        : null;

  // Close floating popovers on outside click
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (event: PointerEvent) => {
      if (hudRef.current && !hudRef.current.contains(event.target as Node)) {
        onOpenPopover(null);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [openPopover, onOpenPopover]);

  return (
    <div ref={hudRef} className="spatial-hud-overlay">
      {/* Top-Left Editorial Title floating over deep space */}
      <div className="spatial-hud-title">
        <span className="spatial-hud-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      {/* Top-Right Compact Floating Frosted Glass Command Cluster */}
      <div className="spatial-hud-controls">
        <div
          className="hud-glass-group hud-view-seg"
          role="group"
          aria-label="Map projection view"
        >
          {(
            [
              { id: "surface", label: "3D", title: "3D Surface globe", Icon: Globe2 },
              { id: "both", label: "Dual", title: "Both hemispheres (B)", Icon: Contrast },
              { id: "map", label: "Map", title: "Flat world map", Icon: MapIcon },
              {
                id: "statistics",
                label: "Stats",
                title: "Country statistics",
                Icon: ChartNoAxesColumn,
              },
            ] as const
          ).map(({ id, label, title: tip, Icon }) => (
            <button
              key={id}
              type="button"
              title={tip}
              className={state.view === id ? "active" : ""}
              aria-pressed={state.view === id}
              onClick={() => onView(id)}
            >
              <Icon size={13} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div
          className="hud-glass-group hud-scope-seg"
          role="group"
          aria-label="Earth intelligence scope"
        >
          <button
            type="button"
            className={!isGlobal ? "active" : ""}
            aria-pressed={!isGlobal}
            onClick={() =>
              onPatch({
                geoLayer: "chain",
                intelScope: "tech",
                intelDeck: "chain",
                supplyFacility: null,
                autoRotate: false,
              })
            }
          >
            <Layers size={12} aria-hidden="true" />
            <span>{techName}</span>
          </button>
          <button
            type="button"
            className={`gld-global-btn${isGlobal ? " active" : ""}`}
            aria-pressed={isGlobal}
            title={`Show all ${totalTechs} technologies & ${counts.total} plants (G)`}
            onClick={() =>
              onPatch({
                geoLayer: "chain",
                intelScope: "global",
                intelDeck:
                  state.intelDeck === "chain"
                    ? state.intelShock
                      ? "stress"
                      : "plants"
                    : state.intelDeck,
                supplyFacility: null,
                autoRotate: false,
              })
            }
          >
            <Globe2 size={12} aria-hidden="true" />
            <span>
              All {totalTechs} ({counts.total})
            </span>
          </button>
        </div>

        <div className="hud-action-pills">
          {shockLabel ? (
            <span className="gld-shock-active-pill hud-glass-pill">
              <button
                type="button"
                className="gld-shock-name"
                aria-expanded={openPopover === "shock"}
                onClick={() =>
                  onOpenPopover(openPopover === "shock" ? null : "shock")
                }
              >
                <ShieldAlert size={13} aria-hidden="true" />
                <span>{shockLabel}</span>
              </button>
              <button
                type="button"
                className="gld-shock-clear"
                aria-label="Clear active stress-test shock overlay"
                onClick={() =>
                  onPatch({
                    intelShock: null,
                    dualShockB: null,
                    championShockId: null,
                    autoRotate: false,
                  })
                }
              >
                <X size={12} />
              </button>
            </span>
          ) : (
            <button
              type="button"
              title="Overlay chokepoint stress-test (S)"
              className={`hud-glass-btn shock${openPopover === "shock" ? " active" : ""}`}
              aria-expanded={openPopover === "shock"}
              onClick={() =>
                onOpenPopover(openPopover === "shock" ? null : "shock")
              }
            >
              <ShieldAlert size={13} aria-hidden="true" />
              <span>Shock</span>
            </button>
          )}

          <button
            type="button"
            title="Toggle composable 3D Earth layers & display settings (L)"
            className={`hud-glass-btn${openPopover === "layers" ? " active" : ""}`}
            aria-expanded={openPopover === "layers"}
            onClick={() =>
              onOpenPopover(openPopover === "layers" ? null : "layers")
            }
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>Layers ({activeLayerCount})</span>
          </button>

          <button
            type="button"
            title={`Interactive ${totalBriefings}-chapter Guided Intel Briefings`}
            className={`hud-glass-btn learn${briefingsOpen || state.briefingId ? " active" : ""}`}
            aria-pressed={briefingsOpen || Boolean(state.briefingId)}
            onClick={() => {
              onOpenPopover(null);
              onToggleBriefings();
            }}
          >
            <GraduationCap size={13} aria-hidden="true" />
            <span>Briefings</span>
          </button>

          <button
            type="button"
            className={`hud-glass-btn hud-cinema-btn${cinemaMode ? " active" : ""}`}
            aria-pressed={cinemaMode}
            aria-label={cinemaMode ? "Exit Cinema Mode" : "Expand Cinema Mode"}
            title={
              cinemaMode ? "Exit Cinema Mode (C)" : "Full-bleed Cinema Mode (C)"
            }
            onClick={onToggleCinema}
          >
            {cinemaMode ? (
              <Minimize2 size={13} aria-hidden="true" />
            ) : (
              <Maximize2 size={13} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Floating Apple-Maps-style Stress-Test Shock Sheet */}
        {openPopover === "shock" && (
          <div
            className="hud-floating-sheet shock-sheet"
            role="dialog"
            aria-label="Chokepoint stress-test shock scenarios"
          >
            <div className="hud-sheet-head">
              <span className="sc-kicker">
                <ShieldAlert size={12} aria-hidden="true" /> 2025–2026 Verified
                Disruption Shocks
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label="Close shock scenarios"
                onClick={() => onOpenPopover(null)}
              >
                <X size={14} />
              </button>
            </div>
            <div className="hud-shock-grid">
              {STRESS_TEST_PRESETS.map((preset) => {
                const active =
                  state.intelShock === preset.id && !state.dualShockB;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`stress-preset-chip${active ? " active" : ""}`}
                    aria-pressed={active}
                    onClick={() => {
                      onPatch({
                        geoLayer: "chain",
                        intelScope: "global",
                        intelDeck: "stress",
                        intelShock: active ? null : preset.id,
                        dualShockB: null,
                        championShockId: null,
                        intelCountry: preset.country,
                        supplyFacility: null,
                        showShading: true,
                        showPlants: true,
                        showArcs: true,
                        autoRotate: false,
                      });
                      onOpenPopover(null);
                    }}
                  >
                    <strong>{preset.shortLabel}</strong>
                    <small>{preset.tag}</small>
                  </button>
                );
              })}
            </div>
            <div className="hud-sheet-divider" />
            <div className="hud-sheet-subhead">
              <Zap size={12} aria-hidden="true" /> Compound Dual-Shock Wargames
            </div>
            <div className="hud-shock-grid">
              {DUAL_SHOCK_PRESETS.map((dp) => {
                const active =
                  state.intelShock === dp.shockA &&
                  state.dualShockB === dp.shockB;
                return (
                  <button
                    key={dp.id}
                    type="button"
                    className={`stress-preset-chip dual-chip${active ? " active" : ""}`}
                    aria-pressed={active}
                    onClick={() => {
                      onPatch({
                        geoLayer: "chain",
                        intelScope: "global",
                        intelDeck: "stress",
                        intelShock: active ? null : dp.shockA,
                        dualShockB: active ? null : dp.shockB,
                        championShockId: null,
                        supplyFacility: null,
                        showShading: true,
                        showPlants: true,
                        showArcs: true,
                        autoRotate: false,
                      });
                      onOpenPopover(null);
                    }}
                  >
                    <strong>{dp.shortLabel}</strong>
                    <small>Dual-Shock</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Apple-Maps-style Unified Layers & Display Sheet */}
        {openPopover === "layers" && (
          <div
            className="hud-floating-sheet layers-sheet"
            role="dialog"
            aria-label="Composable 3D Earth layers and display settings"
          >
            <div className="hud-sheet-head">
              <span className="sc-kicker">Composable 3D Earth Layers</span>
              <button
                type="button"
                className="icon-button"
                aria-label="Close layers sheet"
                onClick={() => onOpenPopover(null)}
              >
                <X size={14} />
              </button>
            </div>

            <div className="hud-toggle-list">
              <button
                type="button"
                className={`gld-toggle-chip${state.showShading ? " active" : ""}`}
                aria-pressed={state.showShading}
                onClick={() =>
                  onPatch({
                    geoLayer: "chain",
                    showShading: !state.showShading,
                  })
                }
              >
                <Globe2 size={13} aria-hidden="true" />
                <span>Country Shading</span>
                <em>{state.showShading ? "ON" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip${state.showPlants ? " active" : ""}`}
                aria-pressed={state.showPlants}
                onClick={() =>
                  onPatch({ geoLayer: "chain", showPlants: !state.showPlants })
                }
              >
                <MapPin size={13} aria-hidden="true" />
                <span>Named Facilities</span>
                <em>{state.showPlants ? "ON" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip${state.showArcs ? " active" : ""}`}
                aria-pressed={state.showArcs}
                onClick={() =>
                  onPatch({ geoLayer: "chain", showArcs: !state.showArcs })
                }
              >
                <Compass size={13} aria-hidden="true" />
                <span>3D Trade Arcs</span>
                <em>{state.showArcs ? "ON" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip champions${state.showHiddenChampions ? " active" : ""}`}
                aria-pressed={state.showHiddenChampions}
                onClick={() =>
                  onPatch({
                    geoLayer: "chain",
                    showHiddenChampions: !state.showHiddenChampions,
                    selectedChampion: state.showHiddenChampions
                      ? null
                      : state.selectedChampion,
                    autoRotate: false,
                  })
                }
              >
                <Crown size={13} aria-hidden="true" />
                <span>Hidden Champions ({HIDDEN_CHAMPIONS.length})</span>
                <em>{state.showHiddenChampions ? "ON" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip maritime${state.showMaritime ? " active" : ""}`}
                aria-pressed={state.showMaritime}
                onClick={() =>
                  onPatch({
                    geoLayer: "chain",
                    showMaritime: !state.showMaritime,
                    selectedChokepoint: state.showMaritime
                      ? null
                      : state.selectedChokepoint,
                    showArcs: true,
                    autoRotate: false,
                  })
                }
              >
                <Anchor size={13} aria-hidden="true" />
                <span>Maritime Straits ({MARITIME_CHOKEPOINTS.length})</span>
                <em>{state.showMaritime ? "ON" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip duel${state.intelDeck === "duel" ? " active" : ""}`}
                aria-pressed={state.intelDeck === "duel"}
                onClick={() => {
                  const turningOn = state.intelDeck !== "duel";
                  onPatch({
                    geoLayer: "chain",
                    intelScope: turningOn ? "global" : state.intelScope,
                    intelDeck: turningOn ? "duel" : "plants",
                    intelShock: null,
                    showShading: true,
                    showPlants: true,
                    autoRotate: false,
                  });
                }}
              >
                <Scale size={13} aria-hidden="true" />
                <span>Economy Duel (A vs B)</span>
                <em>{state.intelDeck === "duel" ? "LIVE" : "OPEN"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip stalled${state.intelPlantFilter === "stalled" && isGlobal ? " active" : ""}`}
                aria-pressed={state.intelPlantFilter === "stalled" && isGlobal}
                onClick={() => {
                  const turningOn = !(
                    state.intelPlantFilter === "stalled" && isGlobal
                  );
                  onPatch({
                    geoLayer: "chain",
                    intelScope: "global",
                    intelDeck: "plants",
                    intelPlantFilter: turningOn ? "stalled" : "all",
                    intelShock: null,
                    showPlants: true,
                    autoRotate: false,
                  });
                }}
              >
                <AlertTriangle size={13} aria-hidden="true" />
                <span>Stalled / Paused ({counts.stalled})</span>
                <em>
                  {state.intelPlantFilter === "stalled" && isGlobal
                    ? "ONLY"
                    : "FILTER"}
                </em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip${state.showSitesOverlay || state.geoLayer === "sites" ? " active" : ""}`}
                aria-pressed={
                  state.showSitesOverlay || state.geoLayer === "sites"
                }
                onClick={() =>
                  onPatch({
                    geoLayer: "chain",
                    showSitesOverlay: !state.showSitesOverlay,
                    autoRotate: false,
                  })
                }
              >
                <MapPin size={13} aria-hidden="true" />
                <span>Historical Mines (MRDS)</span>
                <em>{state.showSitesOverlay ? "STACKED" : "OFF"}</em>
              </button>

              <button
                type="button"
                className={`gld-toggle-chip${state.showRouteOverlay || state.geoLayer === "routes" ? " active" : ""}`}
                aria-pressed={
                  state.showRouteOverlay || state.geoLayer === "routes"
                }
                onClick={() =>
                  onPatch({
                    geoLayer: "chain",
                    showRouteOverlay: !state.showRouteOverlay,
                    autoRotate: false,
                  })
                }
              >
                <RouteIcon size={13} aria-hidden="true" />
                <span>Product Route Story</span>
                <em>{state.showRouteOverlay ? "STACKED" : "OFF"}</em>
              </button>
            </div>

            <div className="hud-sheet-divider" />

            <div className="hud-sheet-prefs">
              <label>
                <span>Basemap</span>
                <select
                  aria-label="Basemap style"
                  value={state.basemap}
                  onChange={(e) =>
                    onPatch({ basemap: e.target.value as State["basemap"] })
                  }
                >
                  <option value="natural">Blue Marble · natural</option>
                  <option value="atlas">Atlas · borders &amp; graticule</option>
                </select>
              </label>
              <label className="hud-check">
                <input
                  type="checkbox"
                  checked={state.reducedMotion}
                  onChange={(e) =>
                    onPatch({
                      reducedMotion: e.target.checked,
                      autoRotate: false,
                    })
                  }
                />
                <span>Reduced motion</span>
              </label>
            </div>

            <div className="hud-sheet-modes">
              <span>Dedicated views:</span>
              <button
                type="button"
                className={state.geoLayer === "routes" ? "active" : ""}
                onClick={() => {
                  onPatch({
                    geoLayer: "routes",
                    country: null,
                    site: null,
                    supplyFacility: null,
                    autoRotate: false,
                  });
                  onOpenPopover(null);
                }}
              >
                Route itinerary only
              </button>
              <button
                type="button"
                className={state.geoLayer === "sites" ? "active" : ""}
                onClick={() => {
                  onPatch({
                    geoLayer: "sites",
                    intelScope: "tech",
                    supplyFacility: null,
                    autoRotate: false,
                  });
                  onOpenPopover(null);
                }}
              >
                Historical sites only
              </button>
            </div>

            <p className="hud-shortcuts-hint">
              Shortcuts: <kbd>1</kbd>–<kbd>6</kbd> stages · <kbd>G</kbd> global
              · <kbd>H</kbd> champions · <kbd>B</kbd> dual · <kbd>S</kbd> shock
              · <kbd>M</kbd> maritime · <kbd>L</kbd> layers · <kbd>C</kbd>{" "}
              cinema · <kbd>⌘K</kbd> command
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
