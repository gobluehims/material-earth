import type { Dispatch, Ref } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  BookOpen,
  MapPin,
  Orbit,
  X,
} from "lucide-react";
import type { Action, State } from "../state";
import {
  data,
  materialById,
  variantById,
  useEntries,
  records,
  formatValue,
  measureNames,
} from "../data";
import { Diagram } from "./Diagram";
import { Statistics } from "./Statistics";
import { GlobalIntelInspector } from "./GlobalIntelInspector";
export function Inspector({
  state,
  dispatch,
  onPatch,
  onJumpToStage,
  onOpenBriefings,
  onOpenBoardroom,
  onSource,
  onUsed,
  onSites,
  onMotorExplainer,
  materialHeadingRef,
}: {
  state: State;
  dispatch: Dispatch<Action>;
  onPatch: (patch: Partial<State>) => void;
  onJumpToStage: (
    technologyId: string,
    variantId: string,
    stageId: string,
    facilityId?: string | null,
  ) => void;
  onOpenBriefings: () => void;
  onOpenBoardroom?: () => void;
  onSource: (ids: string[]) => void;
  onUsed: () => void;
  onSites: () => void;
  onMotorExplainer?: () => void;
  materialHeadingRef?: Ref<HTMLHeadingElement>;
}) {
  if (state.intelScope === "global") {
    return (
      <GlobalIntelInspector
        mode="full"
        state={state}
        onPatch={onPatch}
        onJumpToStage={onJumpToStage}
        onSource={onSource}
        onOpenBriefings={onOpenBriefings}
        onOpenBoardroom={onOpenBoardroom}
      />
    );
  }
  const { tech, variant } = variantById[state.variant];
  const c =
    variant.components.find((c) => c.id === state.component) ??
    variant.components[0];
  const m = materialById[state.material];
  const relationship = c.materials.find((r) => r.material === m.id);
  const used = useEntries(m.id);
  const site = data.sites.find((s) => s.id === state.site);
  const stat = records(m.id, state.measure).find(
    (r) => r.country === state.country,
  );
  const countryMaterials = Array.from(
    new Set(
      data.statistics
        .filter(
          (s) => s.country === state.country && s.value !== null && s.value > 0,
        )
        .map((s) => s.material),
    ),
  );
  return (
    <aside className="inspector" aria-label="Technology and material details">
      <div className="inspector-inner">
        <GlobalIntelInspector
          mode="pinned"
          state={state}
          onPatch={onPatch}
          onJumpToStage={onJumpToStage}
          onSource={onSource}
          onOpenBriefings={onOpenBriefings}
          onOpenBoardroom={onOpenBoardroom}
        />
        <div className="section-line">
          <h2>{variant.name}</h2>
          <button
            className="icon-button"
            aria-label="Technology sources"
            onClick={() => onSource(variant.sources)}
          >
            <BookOpen size={18} />
          </button>
        </div>
        <div className="variant-tabs" aria-label="Design variant">
          {tech.variants.map((v) => (
            <button
              key={v.id}
              aria-pressed={v.id === variant.id}
              className={v.id === variant.id ? "active" : ""}
              onClick={() => dispatch({ type: "variant", id: v.id })}
            >
              {v.label}
            </button>
          ))}
        </div>
        <Diagram
          family={tech.id}
          variant={variant.id}
          components={variant.components}
          active={c.id}
          onSelect={(id) => dispatch({ type: "component", id })}
        />
        {onMotorExplainer && (
          <button
            type="button"
            className="motor-inspector-cta"
            aria-haspopup="dialog"
            onClick={onMotorExplainer}
          >
            <span>
              <Orbit size={16} aria-hidden="true" />
              Interactive 3D cutaway · See how it works
            </span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        )}
        <div className="component-tabs" aria-label="Select component">
          {variant.components.map((comp) => (
            <button
              key={comp.id}
              aria-pressed={comp.id === c.id}
              className={comp.id === c.id ? "active" : ""}
              onClick={() => dispatch({ type: "component", id: comp.id })}
            >
              {comp.name}
            </button>
          ))}
        </div>
        <p className="component-description">{c.description}</p>
        <div
          className="material-chips"
          aria-label="Materials in selected component"
        >
          {c.materials.map((r) => {
            const mat = materialById[r.material];
            return (
              <button
                key={mat.id}
                className={state.material === mat.id ? "active" : ""}
                aria-pressed={state.material === mat.id}
                onClick={() => dispatch({ type: "material", id: mat.id })}
                style={{ "--mineral": mat.color } as React.CSSProperties}
              >
                <strong>{mat.symbol}</strong>
                <span>{mat.name}</span>
                {r.status !== "required" && (
                  <small>
                    {r.status === "optional" ? "Optional" : "Input"}
                  </small>
                )}
              </button>
            );
          })}
        </div>
        <section
          className="material-detail"
          style={{ "--mineral": m.color } as React.CSSProperties}
        >
          <div className="element-tile">
            <span>{m.symbol}</span>
            <small>{m.name}</small>
          </div>
          <div>
            <h3
              ref={materialHeadingRef}
              tabIndex={materialHeadingRef ? -1 : undefined}
            >
              {m.name}
            </h3>
            <p>{relationship?.role ?? m.summary}</p>
            <button className="text-button" onClick={onUsed}>
              Used in {used.length} {used.length === 1 ? "design" : "designs"}{" "}
              <ChevronRight size={14} />
            </button>
          </div>
        </section>
        <div className="material-meaning">
          <span>
            {m.kind}
            {relationship
              ? ` · ${relationship.status}`
              : " · Exploring independently"}
          </span>
          <button
            className="text-button"
            onClick={() => onSource(relationship?.sources ?? m.sources)}
          >
            Source <ArrowUpRight size={13} />
          </button>
        </div>
        {m.feedstocks && (
          <div className="feedstocks">
            <span>Explore constituents</span>
            {m.feedstocks.map((id) => (
              <button
                onClick={() => dispatch({ type: "material", id })}
                key={id}
              >
                {materialById[id].name}
                <ChevronRight size={12} />
              </button>
            ))}
          </div>
        )}
        <p className="geology">{m.geology}</p>
        <button
          className="text-button geology-source"
          onClick={() => onSource(m.sources)}
        >
          Material & geology sources <ArrowUpRight size={12} />
        </button>
        {site && (
          <section className="selected-place">
            <div className="section-line">
              <span>
                <MapPin size={15} /> Selected site
              </span>
              <button
                className="icon-button"
                aria-label="Clear site selection"
                onClick={() => dispatch({ type: "country", name: null })}
              >
                <X size={15} />
              </button>
            </div>
            <h3>{site.name}</h3>
            <p>
              {site.country} · {site.type}
            </p>
            <p>
              {site.lat.toFixed(4)}°, {site.lon.toFixed(4)}°
            </p>
            <p>{site.notes}</p>
            <a href={site.url} target="_blank" rel="noreferrer">
              Original MRDS record <ArrowUpRight size={13} />
            </a>
          </section>
        )}
        {state.country && !site && (
          <section className="selected-place">
            <div className="section-line">
              <span>Selected country</span>
              <button
                className="icon-button"
                aria-label="Clear country selection"
                onClick={() => dispatch({ type: "country", name: null })}
              >
                <X size={15} />
              </button>
            </div>
            <h3>{state.country}</h3>
            <p>
              {measureNames[state.measure]}: {formatValue(stat)}
            </p>
            {!stat && (
              <p>
                This material / measure is not quantified here. Missing does not
                mean zero.
              </p>
            )}
            {countryMaterials.length > 0 && (
              <>
                <small>Other documented material measures</small>
                <div className="country-materials">
                  {countryMaterials.map((id) => (
                    <button
                      key={id}
                      onClick={() =>
                        dispatch({
                          type: "patch",
                          patch: { material: id, site: null },
                        })
                      }
                    >
                      {materialById[id].name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
        <button className="site-list-link" onClick={onSites}>
          <MapPin size={16} />
          {data.sites.filter((s) => s.materials.includes(m.id)).length}{" "}
          documented historical sites
          <ChevronRight size={15} />
        </button>
        <Statistics
          material={m.id}
          measure={state.measure}
          country={state.country}
          onCountry={(name) => dispatch({ type: "country", name })}
          onSource={onSource}
          compact
        />
        <details className="engineering">
          <summary>About this design</summary>
          <p>{tech.purpose}</p>
          <p>{variant.description}</p>
          <h4>What changes with an alternative?</h4>
          <p>{variant.alternative}</p>
          <button
            className="text-button"
            onClick={() => onSource(variant.sources)}
          >
            Inspect engineering sources <ArrowUpRight size={13} />
          </button>
        </details>
      </div>
    </aside>
  );
}
