import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronUp,
  Globe2,
  MapPin,
} from "lucide-react";
import { data, materialById, measureNames, formatValue } from "../data";
import { compactTonnes, tonnageModel } from "../data/tonnage.mjs";
import type { State } from "../state";
import type { CSSProperties } from "react";

export function TonnagePanel({
  state,
  onPatch,
  onCountry,
  onSource,
}: {
  state: State;
  onPatch: (patch: Partial<State>) => void;
  onCountry: (name: string | null) => void;
  onSource: (ids: string[]) => void;
}) {
  const material = materialById[state.material],
    model = tonnageModel(data, state.material, state.measure, state.country);
  const knowledge = state.tonnageTab === "knowledge";
  const period =
    state.measure === "reserves" ? "Stock · MCS 2026" : "2025 estimate";
  const heroText =
    model.hero?.tonnes == null
      ? model.hero?.qualifier === "withheld"
        ? "Withheld"
        : "Unavailable"
      : compactTonnes(model.hero.tonnes);
  return (
    <aside
      className="tonnage-panel"
      data-expanded={state.tonnageOpen}
      data-reduced={state.reducedMotion}
      style={{ "--tonnage-accent": material.color } as CSSProperties}
      aria-label="Material tonnage panel"
    >
      <button
        className="tonnage-handle"
        onClick={() => onPatch({ tonnageOpen: !state.tonnageOpen })}
        aria-expanded={state.tonnageOpen}
        aria-controls="tonnage-content"
      >
        <span>
          <ChartNoAxesColumn size={17} />
          <span>
            Tonnage lens<small>{material.name}</small>
          </span>
        </span>
        {state.tonnageOpen ? (
          <ChevronDown size={16} />
        ) : (
          <ChevronUp size={16} />
        )}
      </button>
      {state.tonnageOpen && (
        <div id="tonnage-content">
          <div className="tonnage-editorial">
            <span className="tonnage-symbol">{material.symbol}</span>
            <div>
              <span className="tonnage-kicker">From the ground up</span>
              <h2>{material.name}</h2>
            </div>
            <button
              className="icon-button"
              aria-label="Tonnage sources and definitions"
              onClick={() => onSource(model.sourceIds)}
            >
              <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="tonnage-tabs" aria-label="Tonnage presentation">
            <button
              aria-pressed={!knowledge}
              onClick={() => onPatch({ tonnageTab: "countries" })}
            >
              Country bars
            </button>
            <button
              aria-pressed={knowledge}
              onClick={() => onPatch({ tonnageTab: "knowledge" })}
            >
              Known & unknown
            </button>
          </div>
          <div className="tonnage-location">
            <span>
              {state.country ? <MapPin size={13} /> : <Globe2 size={13} />}{" "}
              {state.country ?? "Worldwide"}
            </span>
            {state.country && (
              <button onClick={() => onCountry(null)}>World view</button>
            )}
          </div>
          {knowledge ? (
            <>
              <p className="tonnage-story">
                What we know.
                <br />
                <em>What we estimate.</em>
              </p>
              <div className="resource-bars">
                <p className="resource-scale-note">
                  Shared zero baseline · independent figures, do not add
                </p>
                {model.stocks.map((row) => (
                  <section
                    className={`resource-row ${row.category}`}
                    key={row.category}
                  >
                    <div className="resource-row-heading">
                      <h3>{row.label}</h3>
                      <strong
                        title={
                          row.tonnes == null
                            ? "No verified figure"
                            : `${row.tonnes.toLocaleString("en-US")} t`
                        }
                      >
                        {row.tonnes == null
                          ? "Not quantified"
                          : `${row.fact?.qualifier === "greater than" ? "> " : ""}${compactTonnes(row.tonnes)} t`}
                      </strong>
                    </div>
                    <div
                      className={`resource-track ${row.tonnes == null ? "unknown" : ""}`}
                      aria-hidden="true"
                    >
                      {row.tonnes !== null && (
                        <i
                          style={{
                            width: `${(100 * row.tonnes) / model.stockMax}%`,
                          }}
                        />
                      )}
                    </div>
                    <p>
                      {row.fact
                        ? row.category === "reserves"
                          ? `MCS ${row.fact.year} · economic recoverability`
                          : `${"period" in row.fact ? row.fact.period : row.fact.year}`
                        : "No verified assessment in this snapshot."}
                    </p>
                    {row.fact && row.category !== "reserves" && (
                      <small>
                        {row.fact.qualifier === "measured and indicated"
                          ? "Measured + indicated · contained lithium"
                          : row.category === "identified"
                            ? "Unextracted copper · excludes past production"
                            : "Modelled estimate · not confirmed deposits"}
                      </small>
                    )}
                    {row.fact?.note && row.category === "reserves" && (
                      <small>{row.fact.note}</small>
                    )}
                  </section>
                ))}
              </div>
              <p className="tonnage-caveat">
                Reserves sit within the broader resource picture. These
                differently dated figures are <strong>not additive</strong>.
                “Undiscovered” is an assessment, never resources minus reserves.
              </p>
              {state.material !== "copper" && (
                <button
                  className="tonnage-discovery"
                  onClick={() =>
                    onPatch({
                      material: "copper",
                      country: null,
                      site: null,
                      autoRotate: false,
                    })
                  }
                >
                  See copper’s undiscovered estimate <ArrowUpRight size={14} />
                </button>
              )}
            </>
          ) : (
            <>
              <div className="tonnage-headline">
                <strong
                  className={model.hero?.tonnes == null ? "unavailable" : ""}
                >
                  {model.hero?.qualifier === "greater than" ? "> " : ""}
                  {heroText}
                </strong>
                {model.hero?.tonnes != null && <span>metric tonnes</span>}
              </div>
              <p className="tonnage-measure">
                {measureNames[state.measure]} <span>· {period}</span>
              </p>
              {model.concentration && !state.country && (
                <div className="concentration-insight">
                  <span>Concentration signal</span>
                  <strong>
                    {model.concentration.share.toLocaleString("en-US", {
                      maximumFractionDigits: 0,
                    })}
                    %
                  </strong>
                  <p>
                    Three leading quantified country rows ·{" "}
                    {model.concentration.leaders
                      .map((row) => row.country)
                      .join(", ")}
                  </p>
                  <small>
                    Share of the compatible published world total.
                    {model.concentration.hasUnquantifiedRows
                      ? " Withheld or unavailable country rows are excluded."
                      : ""}
                  </small>
                </div>
              )}
              {model.hero?.tonnes != null && (
                <p className="tonnage-exact">
                  {model.hero.tonnes.toLocaleString("en-US")} t ·{" "}
                  {state.country ? "country total" : "published world total"}
                </p>
              )}
              {model.bars.length > 0 ? (
                <>
                  <div className="equalizer-scale">
                    <span>0 baseline</span>
                    <span>{compactTonnes(model.max)} t max</span>
                  </div>
                  <div
                    className="equalizer"
                    aria-label={`${material.name} country ranking; bars use a shared linear scale in metric tonnes`}
                  >
                    {model.bars.map((row, index) => (
                      <button
                        key={row.country}
                        className={`equalizer-column ${state.country === row.country ? "selected" : ""}`}
                        aria-label={`${row.country}: ${formatValue(row)}. Select country.`}
                        aria-pressed={state.country === row.country}
                        onClick={() => onCountry(row.country)}
                      >
                        <div className="equalizer-shaft">
                          {row.tonnes == null ? (
                            <span className="equalizer-unknown">?</span>
                          ) : (
                            <div
                              className="equalizer-fill"
                              style={{
                                height: `${(100 * row.tonnes) / model.max}%`,
                              }}
                            />
                          )}
                        </div>
                        <span className="equalizer-rank">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </button>
                    ))}
                  </div>
                  <ol className="tonnage-country-key">
                    {model.bars.map((row, index) => (
                      <li key={row.country}>
                        <button
                          className={
                            state.country === row.country ? "selected" : ""
                          }
                          aria-label={`Inspect ${row.country} tonnage`}
                          onClick={() => onCountry(row.country)}
                        >
                          <span className="country-number">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>{row.country}</span>
                          <strong>
                            {row.tonnes == null
                              ? row.qualifier === "withheld"
                                ? "Withheld"
                                : "Unavailable"
                              : `${row.qualifier === "greater than" ? "> " : ""}${compactTonnes(row.tonnes)} t`}
                          </strong>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <p className="tonnage-scale-note">
                    {model.hasSelectedOutsideTop
                      ? "Five leaders + your selected country."
                      : "Leading reported countries."}{" "}
                    Scale follows this selection.
                  </p>
                </>
              ) : (
                <div className="tonnage-no-data">
                  <ChartNoAxesColumn size={25} />
                  <p>
                    No verified country series for this material and measure.
                  </p>
                  {state.measure === "refining" && (
                    <button
                      onClick={() =>
                        onPatch({
                          material: "copper",
                          country: null,
                          site: null,
                          autoRotate: false,
                        })
                      }
                    >
                      Explore copper refining <ArrowUpRight size={13} />
                    </button>
                  )}
                </div>
              )}
              {model.hero?.note && (
                <p className="tonnage-caveat">{model.hero.note}</p>
              )}
              <p className="tonnage-basis">
                {model.hero?.basis ??
                  model.bars[0]?.basis ??
                  "Unknown is not zero."}
              </p>
            </>
          )}
          <button
            className="tonnage-source-link"
            onClick={() => onSource(model.sourceIds)}
          >
            USGS · figures, dates & definitions <ArrowUpRight size={13} />
          </button>
        </div>
      )}
    </aside>
  );
}
