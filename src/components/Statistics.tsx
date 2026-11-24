import { ArrowUpRight, Info } from "lucide-react";
import {
  countriesFor,
  records,
  formatValue,
  materialById,
  measureNames,
  data,
} from "../data";
import type { Measure, Statistic } from "../types";
import { concentrationProfile } from "../data/tonnage.mjs";
export function StatBars({
  rows,
  onCountry,
  country,
  max: sharedMax,
}: {
  rows: Statistic[];
  onCountry: (s: string) => void;
  country?: string | null;
  max?: number;
}) {
  const max = sharedMax ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <div className="stat-bars">
      {rows.map((r) => (
        <button
          key={r.id}
          className={`stat-row ${country === r.country ? "selected" : ""}`}
          onClick={() => onCountry(r.country)}
        >
          <div>
            <span>{r.country}</span>
            <strong>{formatValue(r)}</strong>
          </div>
          <div className="bar-track">
            <i
              style={{
                width:
                  r.value == null
                    ? "0"
                    : `${Math.max(r.value > 0 ? 0.7 : 0, (100 * r.value) / max)}%`,
              }}
            />
          </div>
          {r.qualifier === "greater than" && <small>Lower bound</small>}
        </button>
      ))}
    </div>
  );
}
export function Statistics({
  material,
  measure,
  country,
  onCountry,
  onSource,
  compact = false,
}: {
  material: string;
  measure: Measure;
  country: string | null;
  onCountry: (s: string) => void;
  onSource: (ids: string[]) => void;
  compact?: boolean;
}) {
  const rows = countriesFor(material, measure),
    all = records(material, measure),
    total = all.find((r) => r.country === "World total"),
    selected = all.find((r) => r.country === country),
    concentration = concentrationProfile(data, material, measure);
  const m = materialById[material];
  if (!rows.length)
    return (
      <div className="empty-stat">
        <Info size={18} />
        <div>
          <strong>{measureNames[measure]} unavailable</strong>
          <p>
            No verified {measureNames[measure].toLowerCase()} table for{" "}
            {m.name.toLowerCase()} is included in this snapshot.
            {material === "gallium"
              ? " USGS reports low-purity primary gallium output, which is neither mine output nor high-purity refinery output."
              : ""}{" "}
            {measure === "refining"
              ? "Explore copper to compare mine and refinery output."
              : ""}
          </p>
          {measure === "refining" && (
            <span className="subtle">
              Use the material browser or search for copper.
            </span>
          )}
        </div>
      </div>
    );
  return (
    <section className={`statistics ${compact ? "compact" : ""}`}>
      <div className="section-line">
        <h3>{measureNames[measure]}</h3>
        <button
          className="icon-button"
          aria-label={`Sources for ${measureNames[measure]}`}
          onClick={() => onSource([rows[0].source])}
        >
          <ArrowUpRight size={17} />
        </button>
      </div>
      <p className="data-meta">
        {measure === "reserves"
          ? "Stock reported in MCS 2026"
          : "2025 · estimates"}{" "}
        · {rows[0].unit}
      </p>
      <p className="basis">{rows[0].basis}</p>
      {concentration && !compact && (
        <div className="concentration-insight wide">
          <span>Concentration signal</span>
          <strong>
            {concentration.share.toLocaleString("en-US", {
              maximumFractionDigits: 0,
            })}
            %
          </strong>
          <p>
            Three leading quantified country rows:{" "}
            {concentration.leaders.map((row) => row.country).join(", ")}.
          </p>
          <small>
            Share of the compatible published world total.
            {concentration.hasUnquantifiedRows
              ? " Withheld or unavailable country rows are excluded."
              : ""}
          </small>
        </div>
      )}
      {selected && (
        <div className="country-focus">
          <span>{country}</span>
          <strong>{formatValue(selected)}</strong>
          <small>
            {selected.qualifier}
            {selected.note ? ` · ${selected.note}` : ""}
          </small>
        </div>
      )}
      <StatBars
        rows={compact ? rows.slice(0, 4) : rows}
        onCountry={onCountry}
        country={country}
      />
      {total && !compact && (
        <div className="world-total">
          <span>World total, as published</span>
          <strong>{formatValue(total)}</strong>
          {total.note && <p>{total.note}</p>}
        </div>
      )}
      {!compact && all.some((r) => r.country === "Other countries") && (
        <p className="basis">
          Other countries:{" "}
          {formatValue(all.find((r) => r.country === "Other countries"))}. This
          aggregate is not mapped.
        </p>
      )}
      <p className="basis">
        Country totals stay at country scale. No mine output is inferred.{" "}
        {compact ? "Showing the leading reported countries." : ""}
      </p>
    </section>
  );
}
