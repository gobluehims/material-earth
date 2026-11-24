import { ArrowUpRight, Check, Minus } from "lucide-react";
import {
  data,
  materialById,
  variantEntries,
  variantById,
  countriesFor,
  measureNames,
  formatValue,
} from "../data";
import type { State } from "../state";
import type { Countries } from "./WorldMap";
import { WorldMap } from "./WorldMap";
import { toMetricTons } from "../data/units.mjs";
import { StatBars } from "./Statistics";
import { BatteryCompare } from "./BatteryCompare";
export function Compare({
  state,
  world,
  onPatch,
  onCountry,
  onSource,
}: {
  state: State;
  world: Countries | null;
  onPatch: (p: Partial<State>) => void;
  onCountry: (s: string | null) => void;
  onSource: (ids: string[]) => void;
}) {
  if (state.compareMode === "battery")
    return (
      <div className="compare-view battery-compare-view">
        <div className="study-navigation">
          <span>Material Earth / Compare</span>
          <div className="variant-tabs">
            <button className="active" aria-pressed="true">
              Battery design study
            </button>
            <button
              onClick={() =>
                onPatch({
                  compareMode: "variants",
                  compareA: "nmc",
                  compareB: "lfp",
                })
              }
            >
              Other comparisons
            </button>
          </div>
        </div>
        <BatteryCompare
          state={state}
          world={world}
          onPatch={onPatch}
          onCountry={onCountry}
          onSource={onSource}
        />
      </div>
    );
  const isVariant = state.compareMode === "variants";
  const pickA = state.compareMaterialA,
    pickB = state.compareMaterialB;
  const a = variantById[state.compareA] ?? variantById.nmc,
    b = variantById[state.compareB] ?? variantById.lfp;
  const relationships = (id: string) =>
    variantById[id].variant.components.flatMap((c) => c.materials);
  const midsA = isVariant
    ? Array.from(new Set(relationships(a.variant.id).map((r) => r.material)))
    : [materialById[state.compareA]?.id ?? "lithium"];
  const midsB = isVariant
    ? Array.from(new Set(relationships(b.variant.id).map((r) => r.material)))
    : [materialById[state.compareB]?.id ?? "nickel"];
  const ma = midsA.includes(pickA) ? pickA : midsA[0],
    mb = midsB.includes(pickB) ? pickB : midsB[0];
  const rowsA = countriesFor(ma, state.measure),
    rowsB = countriesFor(mb, state.measure);
  const normalize = (rows: typeof rowsA) =>
    rows.map((r) => ({
      ...r,
      value: r.value == null ? null : toMetricTons(r.value, r.unit),
      unit: "t",
    }));
  const na = normalize(rowsA),
    nb = normalize(rowsB);
  const max = Math.max(1, ...[...na, ...nb].map((r) => r.value ?? 0));
  const select = (side: "compareA" | "compareB", value: string) => {
    onPatch({
      [side]: value,
      [side === "compareA" ? "compareMaterialA" : "compareMaterialB"]: "",
    });
  };
  return (
    <div className="compare-view">
      <div className="compare-heading">
        <div>
          <h1>Different designs. Different materials.</h1>
          <p>Follow what changes, and what stays the same.</p>
        </div>
        <div className="variant-tabs">
          <button
            onClick={() =>
              onPatch({
                compareMode: "battery",
                variant: "nmc",
                component: "cathode",
                batteryComponent: "all",
                material: "nickel",
                country: null,
                site: null,
                measure: "production",
              })
            }
          >
            Battery design study
          </button>
          <button
            className={isVariant ? "active" : ""}
            onClick={() =>
              onPatch({
                compareMode: "variants",
                compareA: "nmc",
                compareB: "lfp",
              })
            }
          >
            Technology variants
          </button>
          <button
            className={!isVariant ? "active" : ""}
            onClick={() =>
              onPatch({
                compareMode: "materials",
                compareA: "lithium",
                compareB: "nickel",
              })
            }
          >
            Materials
          </button>
        </div>
      </div>
      <div className="compare-columns">
        {[0, 1].map((side) => {
          const v = side ? b : a,
            mids = side ? midsB : midsA,
            mid = side ? mb : ma,
            rows = side ? nb : na,
            original = side ? rowsB : rowsA;
          return (
            <section key={side} className="comparison-column">
              <label>
                {side ? "Alternative" : "Starting point"}
                <select
                  aria-label={
                    side
                      ? "Compare second selection"
                      : "Compare first selection"
                  }
                  value={isVariant ? v.variant.id : mid}
                  onChange={(e) =>
                    select(side ? "compareB" : "compareA", e.target.value)
                  }
                >
                  {isVariant
                    ? variantEntries.map(({ tech, variant }) => (
                        <option value={variant.id} key={variant.id}>
                          {tech.name} · {variant.label}
                        </option>
                      ))
                    : data.materials.map((m) => (
                        <option value={m.id} key={m.id}>
                          {m.name}
                        </option>
                      ))}
                </select>
              </label>
              <h3>{isVariant ? v.variant.name : materialById[mid].name}</h3>
              <p className="compare-description">
                {isVariant ? v.variant.description : materialById[mid].summary}
              </p>
              {isVariant && (
                <label className="map-material">
                  Map a constituent
                  <select
                    value={mid}
                    aria-label={
                      side ? "Second map material" : "First map material"
                    }
                    onChange={(e) =>
                      onPatch({
                        [side ? "compareMaterialB" : "compareMaterialA"]:
                          e.target.value,
                      })
                    }
                  >
                    {mids.map((id) => (
                      <option value={id} key={id}>
                        {materialById[id].name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <WorldMap
                world={world}
                rows={original}
                country={state.country}
                material={mid}
                measure={state.measure}
                onCountry={onCountry}
                compact
                color={side ? "#e5ae87" : "#b8c99d"}
              />
              <div className="section-line">
                <h4>
                  {materialById[mid].name} · {measureNames[state.measure]}
                </h4>
                <button
                  className="icon-button"
                  aria-label={`Compare sources for ${materialById[mid].name}`}
                  onClick={() =>
                    onSource(
                      original[0]
                        ? [original[0].source]
                        : materialById[mid].sources,
                    )
                  }
                >
                  <ArrowUpRight size={15} />
                </button>
              </div>
              <p className="data-meta">
                {rows.length ? (
                  <>
                    {state.measure === "reserves"
                      ? "Stock as published in 2026"
                      : "2025 estimates"}{" "}
                    · metric tons (t)
                  </>
                ) : (
                  "No verified quantitative series"
                )}
              </p>
              <p className="basis">
                {original[0]?.basis ??
                  "No verified quantitative series in this snapshot."}
              </p>
              {state.country && (
                <div className="country-focus">
                  <span>{state.country}</span>
                  <strong>
                    {formatValue(rows.find((r) => r.country === state.country))}
                  </strong>
                </div>
              )}
              {rows.length ? (
                <StatBars
                  rows={rows.slice(0, 6)}
                  max={max}
                  onCountry={onCountry}
                  country={state.country}
                />
              ) : (
                <p className="empty-stat">
                  Unavailable for this material and measure.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <p className="comparison-note">
        Bars share one mass scale. Published kg and kt values are explicitly
        converted to metric tons. These are commodity totals, not material
        requirements per technology. Differing material bases are stated above.
      </p>
      {isVariant && (
        <section className="comparison-matrix">
          <h3>What changes in the featured components?</h3>
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>{a.variant.label}</th>
                <th>{b.variant.label}</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(new Set([...midsA, ...midsB])).map((id) => (
                <tr key={id}>
                  <th>
                    <span style={{ color: materialById[id].color }}>
                      {materialById[id].symbol}
                    </span>{" "}
                    {materialById[id].name}
                  </th>
                  {[a, b].map((v) => {
                    const rels = relationships(v.variant.id).filter(
                      (r) => r.material === id,
                    );
                    const status = rels.some((r) => r.status === "required")
                      ? "Required"
                      : rels.some((r) => r.status === "manufacturing input")
                        ? "Manufacturing input"
                        : rels.length
                          ? "Optional"
                          : "Not in featured design";
                    return (
                      <td key={v.variant.id + status}>
                        {rels.length ? (
                          <Check size={13} />
                        ) : (
                          <Minus size={13} />
                        )}{" "}
                        {status}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p>{b.variant.alternative}</p>
          <button
            className="text-button"
            onClick={() =>
              onSource([
                ...new Set([...a.variant.sources, ...b.variant.sources]),
              ])
            }
          >
            Compare the engineering sources <ArrowUpRight size={14} />
          </button>
        </section>
      )}
    </div>
  );
}
