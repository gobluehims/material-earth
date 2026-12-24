import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Download,
  Layers,
  Check,
} from "lucide-react";
import { data, allSources, materialById, formatValue } from "../data";
import {
  batteryModel,
  batteryRows,
  relativeBatteryChange,
  normalizeCapacity,
  comparisonCsv,
  comparisonExport,
  supplyProfile,
} from "../data/battery.mjs";
import type { BatteryValue } from "../data/battery.mjs";
import type { State } from "../state";
import { BatteryCell } from "./BatteryCell";
import { WorldMap } from "./WorldMap";
import type { Countries } from "./WorldMap";

const components = [
  {
    id: "cathode",
    name: "Cathode",
    detail: "The active material changes with the chemistry.",
  },
  {
    id: "separator",
    name: "Separator",
    detail:
      "Separates the electrodes while allowing ion transport. Quantity is outside the selected model table.",
  },
  {
    id: "electrolyte",
    name: "Electrolyte",
    detail:
      "Electrolyte fills pores in both electrodes and the separator, carrying lithium ions. Its quantity, including lithium, is outside Table 12.",
  },
  {
    id: "anode",
    name: "Anode",
    detail:
      "Both reference designs use graphite. Its natural/synthetic split is unspecified.",
  },
  {
    id: "collectors",
    name: "Current collectors",
    detail:
      "Copper and aluminium carry current. Their quantities are outside the selected model table.",
  },
];
const number = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const quantity = (value: BatteryValue) =>
  value.status === "absent"
    ? "Not in cathode"
    : value.kg === null
      ? "Unquantified"
      : `${number(value.kg)} kg`;
const percent = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const save = (contents: string, name: string, type: string) => {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
function Quantity({ value, max }: { value: BatteryValue; max: number }) {
  return (
    <div className="battery-quantity">
      <strong>
        {value.status === "absent"
          ? "Not in cathode"
          : value.kg === null
            ? "Unquantified"
            : `${number(value.kg)} kg`}
      </strong>
      {value.status === "modeled" &&
      value.value !== null &&
      value.kg !== null ? (
        <>
          <span className="battery-track">
            <i style={{ width: `${(value.kg / max) * 100}%` }} />
          </span>
          <small>{value.value.toFixed(2)} kg/kWh · modeled</small>
        </>
      ) : (
        <small>
          {value.status === "absent"
            ? "Defined cathode chemistry"
            : "Quantity not published"}
        </small>
      )}
    </div>
  );
}
export function BatteryCompare({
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
  const [draft, setDraft] = useState(String(state.batteryCapacity));
  const supplyRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const technologyRef = useRef<HTMLElement>(null);
  const comparisonRef = useRef<HTMLElement>(null);
  const evidenceRef = useRef<HTMLDetailsElement>(null);
  const capacityRef = useRef<HTMLInputElement>(null);
  const [exportNotice, setExportNotice] = useState("");
  const validCapacity =
    draft.trim() !== "" &&
    Number.isFinite(Number(draft)) &&
    Number(draft) >= 1 &&
    Number(draft) <= 200;
  useEffect(
    () => setDraft(String(state.batteryCapacity)),
    [state.batteryCapacity],
  );
  useEffect(() => {
    // Also discard an invalid, uncommitted draft when history restores the same
    // capacity with a different material, stage or country.
    const restoreDraft = () =>
      setDraft(
        String(
          normalizeCapacity(
            new URLSearchParams(location.search).get("capacity"),
          ),
        ),
      );
    window.addEventListener("popstate", restoreDraft);
    return () => window.removeEventListener("popstate", restoreDraft);
  }, []);
  const rows = batteryRows(state.batteryCapacity);
  const selected = rows.find((r) => r.material === state.material) ?? rows[1];
  const shown = rows.filter((r) =>
    state.batteryComponent === "all"
      ? r.component !== "collectors"
      : r.component === state.batteryComponent,
  );
  const profile = supplyProfile(
    data.statistics,
    selected.material,
    state.measure === "refining" ? "refining" : "production",
  );
  const activeMeasure =
    state.measure === "refining" ? "refining" : "production";
  const focus = profile.countries.find((c) => c.country === state.country);
  const max = Math.max(
    1,
    ...rows.flatMap((r) => [r.nmc811.kg ?? 0, r.lfp.kg ?? 0]),
  );
  const component = components.find((c) => c.id === state.batteryComponent);
  const activeComponent = component?.id ?? selected.component;
  const hasMaterial = shown.length > 0;
  const nickel = rows.find((r) => r.material === "nickel")!;
  const lithium = rows.find((r) => r.material === "lithium")!;
  const graphite = rows.find((r) => r.material === "graphite")!;
  const change = relativeBatteryChange(selected);
  const requirementCovered =
    selected.nmc811.value !== null || selected.lfp.value !== null;
  const miningCovered = data.statistics.some(
    (row) => row.material === selected.material && row.measure === "production",
  );
  const refiningCovered = data.statistics.some(
    (row) => row.material === selected.material && row.measure === "refining",
  );
  const materialName =
    selected.material === "graphite"
      ? "Graphite"
      : materialById[selected.material].name;
  const geographyName =
    selected.material === "graphite" ? "Natural graphite" : materialName;
  const takeaway =
    change === null
      ? selected.lfp.status === "absent"
        ? "Not in the defined LFP cathode. Whole-pack quantity is unknown."
        : "A quantity difference is not established by this table."
      : change === 0
        ? "Equal at the source table’s published precision."
        : `About ${Math.abs(change).toLocaleString("en-US", { maximumFractionDigits: 0 })}% ${change > 0 ? "more" : "less"} ${materialName.toLowerCase()} in this LFP reference design.`;
  const moveTo = (element: HTMLElement | null) => {
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({
      block: "start",
      behavior:
        state.reducedMotion ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  };
  const explore = () => {
    // The action names the stage explicitly. Never swap a missing refining series.
    onPatch({
      material: selected.material,
      component: selected.component,
      measure: activeMeasure,
      autoRotate: false,
    });
    moveTo(supplyRef.current);
  };
  const openEvidence = () => {
    if (evidenceRef.current) evidenceRef.current.open = true;
    moveTo(evidenceRef.current?.querySelector("summary") ?? null);
  };
  const setCapacity = (value: string) => {
    setDraft(value);
    setExportNotice("");
    const n = Number(value);
    if (value.trim() && Number.isFinite(n) && n >= 1 && n <= 200)
      onPatch({ batteryCapacity: n });
  };
  const chooseComponent = (id: string) => {
    const row =
      id === "all"
        ? selected.component === "collectors"
          ? rows[1]
          : selected
        : rows.find((r) => r.component === id);
    onPatch({
      batteryComponent: id,
      component: id === "all" ? selected.component : id,
      country: null,
      site: null,
      autoRotate: false,
      ...(row
        ? {
            material: row.material,
            component: row.component,
            country: null,
            site: null,
          }
        : {}),
    });
  };
  const chooseMaterial = (material: string) => {
    const row = rows.find((r) => r.material === material);
    if (!row) return;
    onPatch({
      material,
      component: row.component,
      batteryComponent:
        state.batteryComponent === "all" && row.component !== "collectors"
          ? "all"
          : row.component,
      country: null,
      site: null,
      autoRotate: false,
    });
  };
  const exportData = (format: "csv" | "json") => {
    const selection = {
      material: selected.material,
      component: state.batteryComponent,
      stage: activeMeasure,
      country: state.country,
      url: location.href,
    };
    const contents =
      format === "csv"
        ? comparisonCsv(state.batteryCapacity)
        : JSON.stringify(
            comparisonExport(
              state.batteryCapacity,
              data.statistics,
              allSources,
              selection,
            ),
            null,
            2,
          );
    save(
      contents,
      `material-earth-nmc811-lfp-${state.batteryCapacity}kWh.${format}`,
      format === "csv" ? "text/csv;charset=utf-8" : "application/json",
    );
    setExportNotice(
      `${format.toUpperCase()} export prepared with assumptions and sources.`,
    );
  };
  return (
    <div className="battery-study" data-reduced-motion={state.reducedMotion}>
      <div className="battery-setup">
        <div className="battery-intro">
          <span className="study-eyebrow">
            Design study 01 · Battery chemistry
          </span>
          <h1>
            Same capacity.
            <br />
            <em>Different dependencies.</em>
          </h1>
          <p>
            Compare NMC811 with LFP, look inside the electrodes, and follow each
            material into its global supply context.
          </p>
        </div>

        <section className="battery-controls" aria-label="Comparison basis">
          <div className="capacity-control">
            <label htmlFor="battery-capacity">Reference battery capacity</label>
            <div>
              <input
                ref={capacityRef}
                id="battery-capacity"
                type="number"
                min="1"
                max="200"
                step="any"
                value={draft}
                aria-invalid={!validCapacity}
                aria-describedby="capacity-help"
                onChange={(e) => setCapacity(e.target.value)}
              />
              <span>kWh</span>
            </div>
            <p id="capacity-help">
              {validCapacity
                ? "Fixed source intensities × capacity"
                : "Enter a capacity from 1 to 200 kWh. Results retain the last valid value."}
            </p>
          </div>
          <div className="capacity-presets" aria-label="Capacity presets">
            {[1, 60, 75, 100].map((n) => (
              <button
                key={n}
                aria-pressed={validCapacity && state.batteryCapacity === n}
                onClick={() => setCapacity(String(n))}
              >
                {n} kWh
              </button>
            ))}
          </div>
          <div className="battery-evidence-label">
            <span className="model-badge">2023 reference model</span>
            <span>2023 model · 2024 publication</span>
            <button
              className="text-button"
              onClick={() => onSource([batteryModel.source.id])}
            >
              Table 12 & methodology <ArrowUpRight size={13} />
            </button>
          </div>
        </section>
      </div>
      <nav className="battery-intent-nav" aria-label="Choose how to begin">
        <button onClick={() => moveTo(technologyRef.current)}>
          <span>Explore the technology</span>
          <small>Inspect the cell layers and what each component does.</small>
        </button>
        <button onClick={() => moveTo(comparisonRef.current)}>
          <span>Compare designs</span>
          <small>
            See published material quantities at your chosen capacity.
          </small>
        </button>
        <button onClick={openEvidence}>
          <span>Review the evidence</span>
          <small>Check sources, assumptions, gaps, and export options.</small>
        </button>
      </nav>
      <div className="battery-context" aria-label="Current comparison">
        <span>
          <b>NMC811</b> <span>vs</span> <b>LFP</b>
        </span>
        <button
          onClick={() => moveTo(capacityRef.current)}
          aria-label="Change reference capacity"
        >
          {number(state.batteryCapacity)} kWh <span>· Edit</span>
        </button>
      </div>
      <div className="battery-takeaways" aria-label="Key comparison results">
        <div>
          <span>Cathode nickel · NMC811 → LFP</span>
          <strong>
            {number(nickel.nmc811.kg!)} <small>kg</small>{" "}
            <ArrowRight size={19} />{" "}
            <span className="absence-summary">Not in cathode</span>
          </strong>
          <p>Source dash · absence in the defined LFP cathode.</p>
        </div>
        <div>
          <span>Cathode lithium · both designs</span>
          <strong>
            {number(lithium.nmc811.kg!)} <small>kg each</small>
          </strong>
          <p>Equal at the source table’s published precision.</p>
        </div>
        <div>
          <span>Anode graphite · NMC811 → LFP</span>
          <strong>
            {number(graphite.nmc811.kg!)} <ArrowRight size={19} />{" "}
            {number(graphite.lfp.kg!)} <small>kg</small>
          </strong>
          <p>Natural/synthetic split unspecified.</p>
        </div>
      </div>

      <div className="battery-inspection">
        <section
          ref={technologyRef}
          className="battery-anatomy"
          aria-label="Battery component comparison"
          tabIndex={-1}
        >
          <div className="study-section-title">
            <span>01 / Inside the battery</span>
            <button
              className="text-button"
              onClick={() => onSource(["electrolyte", "doe", "battery"])}
            >
              Diagram evidence <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="chemistry-identities">
            <div>
              <h3>NMC811</h3>
              <span>LiNi₀.₈Mn₀.₁Co₀.₁O₂</span>
            </div>
            <div>
              <h3>LFP</h3>
              <span>LiFePO₄</span>
            </div>
          </div>
          <BatteryCell
            active={activeComponent}
            onSelect={chooseComponent}
            capacity={state.batteryCapacity}
          />
          <div
            className="battery-component-tabs cell-controls"
            aria-label="Inspect a cell component"
          >
            {components.map((c) => (
              <button
                key={c.id}
                aria-pressed={activeComponent === c.id}
                onClick={() => chooseComponent(c.id)}
              >
                {activeComponent === c.id && <Check size={14} />} {c.name}
              </button>
            ))}
          </div>
          <button
            className="text-button mobile-result-link"
            onClick={() => moveTo(resultRef.current)}
          >
            View{" "}
            {hasMaterial
              ? materialName.toLowerCase()
              : component?.name.toLowerCase()}{" "}
            result <ArrowRight size={14} />
          </button>
        </section>
        <section
          className="battery-selected"
          aria-label="Selected material result"
          ref={resultRef}
          tabIndex={-1}
        >
          <div className="study-section-title">
            <span>02 / The material difference</span>
          </div>
          <label className="selected-material-picker">
            Inspect material
            <select
              aria-label="Inspect battery material"
              value={hasMaterial ? selected.material : ""}
              onChange={(e) => chooseMaterial(e.target.value)}
            >
              {!hasMaterial && (
                <option value="">{component?.name} · unquantified</option>
              )}
              {rows.map((r) => (
                <option key={r.material} value={r.material}>
                  {r.material === "graphite"
                    ? "Graphite"
                    : materialById[r.material].name}{" "}
                  ·{" "}
                  {r.component === "collectors"
                    ? "current collector"
                    : r.component}
                </option>
              ))}
            </select>
          </label>
          <div aria-live="polite" aria-atomic="true">
            <h3>{hasMaterial ? materialName : component?.name}</h3>
            <p className="selected-scope">
              {hasMaterial
                ? `${selected.component === "collectors" ? "Current collector" : selected.component === "anode" ? "Anode only" : "Cathode only"} · modeled reference · ${number(state.batteryCapacity)} kWh`
                : "Both designs · quantity outside Table 12"}
            </p>
            <div className="selected-quantities">
              <div>
                <span>NMC811</span>
                <strong>
                  {hasMaterial ? quantity(selected.nmc811) : "Unquantified"}
                </strong>
              </div>
              <div>
                <span>LFP</span>
                <strong>
                  {hasMaterial ? quantity(selected.lfp) : "Unquantified"}
                </strong>
              </div>
            </div>
            <p className="selected-takeaway">
              {hasMaterial
                ? takeaway
                : "Present in both designs; no mass is substituted for an unpublished quantity."}
            </p>
            {hasMaterial && selected.deltaKg !== null && (
              <p className="selected-scope">
                LFP − NMC811: {selected.deltaKg > 0 ? "+" : ""}
                {number(selected.deltaKg)} kg ·{" "}
                {change === null ? "defined cathode only" : "NMC811 baseline"}
              </p>
            )}
          </div>
          <p className="battery-scope selected-qualification">
            {!hasMaterial
              ? component?.detail
              : selected.material === "graphite"
                ? "Battery graphite: natural/synthetic split unspecified. Map: natural graphite only; country output is commodity context, not this battery’s suppliers."
                : selected.material === "lithium"
                  ? "Cathode lithium only; electrolyte lithium is outside this table. Equal source values do not imply equality across all battery designs."
                  : selected.lfp.status === "absent"
                    ? "The source dash means absent from this cathode, not zero in a complete pack."
                    : "Partial material inventory; no complete pack mass or supplier allocation. Unquantified is not zero."}
          </p>
          {hasMaterial && (
            <button className="battery-geography-action" onClick={explore}>
              Explore {geographyName.toLowerCase()} {activeMeasure}{" "}
              <ArrowRight size={17} />
            </button>
          )}
          {hasMaterial && !profile.countries.length && (
            <p className="battery-scope">
              No reviewed {activeMeasure} series. Explore to see the coverage
              limit.
            </p>
          )}
          <button
            className="text-button selected-evidence"
            onClick={openEvidence}
          >
            <BookOpen size={14} /> Evidence & scope
          </button>
        </section>
      </div>

      <section
        ref={comparisonRef}
        className="battery-material-section"
        aria-label="Normalized material comparison"
        tabIndex={-1}
      >
        <div className="study-section-title">
          <span>Material detail / Compare quantities</span>
          <button className="text-button" onClick={openEvidence}>
            <BookOpen size={14} /> Evidence & scope
          </button>
        </div>
        <div
          className="battery-component-tabs"
          aria-label="Filter battery components"
        >
          <button
            aria-pressed={state.batteryComponent === "all"}
            onClick={() => chooseComponent("all")}
          >
            Key materials
          </button>
          {components.map((c) => (
            <button
              key={c.id}
              aria-pressed={state.batteryComponent === c.id}
              onClick={() => chooseComponent(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <p className="battery-scope">
          Partial inventory · not a complete pack mass. Display rounded to 0.1
          kg; exports retain calculation precision.
        </p>
        {shown.length ? (
          <div
            className="battery-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Material quantities table"
          >
            <table className="battery-table">
              <caption>
                Modeled material quantities for {number(state.batteryCapacity)}{" "}
                kWh. Select a material to update the geography below.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">NMC811</th>
                  <th scope="col">LFP</th>
                  <th scope="col">Change with LFP</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      r.material === selected.material ? "selected" : ""
                    }
                  >
                    <th scope="row">
                      <button
                        aria-pressed={r.material === selected.material}
                        onClick={() => chooseMaterial(r.material)}
                      >
                        <span style={{ color: materialById[r.material].color }}>
                          {materialById[r.material].symbol}
                        </span>
                        <span>
                          {materialById[r.material].name}
                          <small>
                            {r.component === "collectors"
                              ? "Current collector"
                              : r.component}
                          </small>
                        </span>
                        <ArrowDown size={13} />
                      </button>
                    </th>
                    <td data-label="NMC811">
                      <Quantity value={r.nmc811} max={max} />
                    </td>
                    <td data-label="LFP">
                      <Quantity value={r.lfp} max={max} />
                    </td>
                    <td className="battery-delta" data-label="Change with LFP">
                      {r.deltaKg === null
                        ? "Unquantified"
                        : `${r.deltaKg > 0 ? "+" : ""}${number(r.deltaKg)} kg`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="battery-empty">
            <Layers size={26} />
            <div>
              <h3>{component?.name}: quantity not published</h3>
              <p>
                This component is part of both designs. The selected Argonne
                table does not quantify it; no zero or estimated mass is
                substituted.
              </p>
            </div>
          </div>
        )}
        <p className="battery-scope">
          All quantity bars share a zero-based mass scale. “Not in cathode”
          applies only to the defined cathode; “unquantified” is not zero.
          Uncertainty is not quantified in the source.
        </p>
      </section>

      {shown.length > 0 && (
        <section
          className="battery-supply"
          ref={supplyRef}
          tabIndex={-1}
          aria-label="Material supply context"
        >
          <div className="study-section-title">
            <span>03 / Follow the material</span>
            <div className="study-section-actions">
              <button
                className="text-button"
                onClick={() =>
                  onPatch({
                    view: "surface",
                    geoLayer: "chain",
                    supplyStage: "chemical-refining",
                    supplyChem: ["iron", "phosphorus"].includes(selected.material)
                      ? "lfp"
                      : "all",
                    supplyFacility: null,
                    batteryReturn: true,
                    autoRotate: false,
                  })
                }
              >
                Open 6-stage supply chain <ArrowUpRight size={14} />
              </button>
              <button
                className="text-button"
                onClick={() =>
                  onPatch({
                    view: "surface",
                    geoLayer: "sites",
                    batteryReturn: true,
                    measure: activeMeasure,
                    variant: ["iron", "phosphorus"].includes(selected.material)
                      ? "lfp"
                      : "nmc",
                    component: selected.component,
                    material: selected.material,
                    autoRotate: false,
                  })
                }
              >
                Open Earth view <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
          <div className="supply-heading">
            <div>
              <h3>{geographyName} around the world</h3>
              <p>
                2025 estimates · USGS MCS 2026. Commodity context, not an
                allocation of this battery’s suppliers.
              </p>
            </div>
            <label>
              Material
              <select
                aria-label="Battery supply material"
                value={selected.material}
                onChange={(e) => chooseMaterial(e.target.value)}
              >
                {rows.map((r) => (
                  <option key={r.material} value={r.material}>
                    {materialById[r.material].name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="evidence-coverage" aria-label="Evidence coverage">
            <button onClick={() => moveTo(comparisonRef.current)}>
              <span>Material requirement</span>
              <strong>{requirementCovered ? "Covered" : "Unavailable"}</strong>
              <small>
                {requirementCovered
                  ? "Argonne Table 12"
                  : "No published quantity"}
              </small>
            </button>
            <button
              aria-pressed={activeMeasure === "production"}
              onClick={() => {
                onPatch({ measure: "production", country: null });
                moveTo(supplyRef.current);
              }}
            >
              <span>Mining</span>
              <strong>{miningCovered ? "Covered" : "Unavailable"}</strong>
              <small>
                {miningCovered
                  ? "2025 country estimates"
                  : "No reviewed series"}
              </small>
            </button>
            <button
              aria-pressed={activeMeasure === "refining"}
              onClick={() => {
                onPatch({ measure: "refining", country: null });
                moveTo(supplyRef.current);
              }}
            >
              <span>Refining</span>
              <strong>{refiningCovered ? "Covered" : "Unavailable"}</strong>
              <small>
                {refiningCovered
                  ? "2025 country estimates"
                  : "No reviewed series"}
              </small>
            </button>
            <button
              onClick={() =>
                onPatch({
                  view: "surface",
                  geoLayer: "chain",
                  supplyStage: "chemical-refining",
                  supplyChem: ["iron", "phosphorus"].includes(selected.material)
                    ? "lfp"
                    : "all",
                  supplyFacility: null,
                  batteryReturn: true,
                  autoRotate: false,
                })
              }
            >
              <span>Battery-grade conversion</span>
              <strong>6-stage atlas</strong>
              <small>Li₂CO₃/LiOH, NiSO₄, CoSO₄, FePO₄ &amp; plants</small>
            </button>
            <button onClick={openEvidence}>
              <span>Supplier allocation</span>
              <strong>Unavailable</strong>
              <small>No country-to-battery links</small>
            </button>
          </div>
          {selected.material === "graphite" && (
            <p className="supply-caveat">
              Map: natural graphite only. The battery model’s natural/synthetic
              mix is unspecified; this is not the full anode supply chain.
            </p>
          )}
          {profile.countries.length ? (
            <div className="supply-grid">
              <div>
                <WorldMap
                  world={world}
                  rows={profile.countries}
                  country={state.country}
                  material={selected.material}
                  measure={activeMeasure}
                  onCountry={onCountry}
                  compact
                  color={materialById[selected.material].color}
                />
                <p className="battery-scope">
                  Shading represents relative commodity output. Dark regions may
                  be unquantified.
                </p>
              </div>
              <div className="supply-facts">
                <label>
                  Inspect a country
                  <select
                    aria-label="Battery supply country"
                    value={state.country ?? ""}
                    onChange={(e) => onCountry(e.target.value || null)}
                  >
                    <option value="">Global context</option>
                    {state.country && !focus && (
                      <option value={state.country}>
                        {state.country} · no reviewed record
                      </option>
                    )}
                    {profile.countries.map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.country}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="study-eyebrow">
                  {state.country
                    ? "Selected country"
                    : "Largest reported country value"}
                </span>
                <h4>{state.country ?? profile.leader?.country}</h4>
                <strong className="supply-share">
                  {state.country
                    ? focus?.share == null
                      ? "Share unavailable"
                      : `${percent(focus.share)}%`
                    : profile.leader?.share == null
                      ? "Share unavailable"
                      : `${percent(profile.leader.share)}%`}
                </strong>
                <p>
                  {formatValue(
                    state.country ? focus : (profile.leader ?? undefined),
                  )}{" "}
                  · {profile.world?.year ?? "Dated source"}
                </p>
                <p className="battery-scope">
                  Share of the published world total, using the same unit and
                  basis: {profile.world?.basis}. Rounded estimates may not sum
                  exactly.
                </p>
                {profile.world?.note && (
                  <p className="supply-caveat">{profile.world.note}</p>
                )}
                {focus?.note && <p className="supply-caveat">{focus.note}</p>}
                <button
                  className="text-button"
                  onClick={() =>
                    onSource([
                      ...new Set(profile.countries.map((r) => r.source)),
                    ])
                  }
                >
                  Country data & denominator <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="battery-empty">
              <Layers size={26} />
              <div>
                <h3>
                  No reviewed{" "}
                  {activeMeasure === "refining" ? "refining" : "mining"} series
                  for {materialById[selected.material].name.toLowerCase()}
                </h3>
                <p>
                  This dataset does not establish the concentration of this
                  stage. Mining output is never substituted for refining or
                  battery-grade conversion.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="battery-method" aria-label="Comparison methodology">
        <div className="study-section-title">
          <span>04 / Keep the evidence</span>
          <span className="model-badge">Model v{batteryModel.version}</span>
        </div>
        <p>
          {batteryModel.formula}. Inputs come from Argonne’s Table 12, printed
          p. 83. This is a transparent scaling calculation, not a new BatPaC
          simulation.
        </p>
        <details ref={evidenceRef}>
          <summary>
            Evidence & scope · assumptions, uncertainty & coverage
          </summary>
          <p>{batteryModel.basis}</p>
          <p>
            All quantity bars share a zero-based mass scale. Display quantities
            are rounded to one decimal place, while calculations use original
            intensities. An apparent equality is equality only at published
            precision. A percent change uses the modeled NMC811 intensity as its
            baseline; absent, unknown and zero baselines have no relative
            percentage.
          </p>
          {components.map((c) => (
            <p key={c.id}>
              <strong>{c.name}.</strong> {c.detail}
            </p>
          ))}
          <p>
            The shared planar cross-section follows the existing electrolyte
            reference (DandeLiion, introduction and Figure 1) and DOE collector
            relationships. Electrolyte occupies pores in both electrodes and
            separator. Particle shapes, widths and layer thicknesses are
            illustrative; no commercial format is assigned to either chemistry.
          </p>
          <p>{batteryModel.uncertainty}</p>
          <p>{batteryModel.scope}</p>
          <p>
            Published LFP dashes for nickel, cobalt and manganese are
            interpreted as absent from the defined cathode. Iron and phosphorus
            are present in LFP but not quantified in Table 12. Manufacturing
            locations, supplier relationships and country allocations are not
            inferred.
          </p>
          <p>
            Engineering model: May 2023. Country production: 2025 estimates from
            USGS MCS 2026. These are independent evidence layers, not a single
            dated supply-chain model.
          </p>
          <button
            className="text-button"
            onClick={() => onSource([batteryModel.source.id, "battery", "doe"])}
          >
            Open source records <ArrowUpRight size={14} />
          </button>
        </details>
        <div className="battery-export">
          <div>
            <h3>Take this comparison with you.</h3>
            <p>
              CSV includes quantities and assumptions. JSON also includes source
              records and the reviewed global supply context.
            </p>
          </div>
          <div>
            <button disabled={!validCapacity} onClick={() => exportData("csv")}>
              <Download size={15} /> Export CSV
            </button>
            <button
              disabled={!validCapacity}
              onClick={() => exportData("json")}
            >
              <Download size={15} /> Export JSON
            </button>
          </div>
        </div>
        <p className="export-status" role="status">
          {exportNotice}
        </p>
      </section>
    </div>
  );
}
