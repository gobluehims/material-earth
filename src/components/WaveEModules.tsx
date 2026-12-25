import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calculator,
  Clock,
  Crown,
  Factory,
  Flag,
  Globe2,
  Layers,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  EXPORT_CONTROL_TIMELINE,
  GEOLOGY_PARADOXES,
  OWNERSHIP_MATRIX,
  PHYSICAL_CONSTRAINTS,
} from "../data/intel-overlays";
import { STATUS_LABELS, type Provenance } from "../data/supply-chains";
import {
  allDossierCountries,
  buildCountryDossier,
} from "../data/countryDossier";
import {
  computeScaleDemand,
  SCALE_PRESETS,
} from "../data/scaleCalculator";
import { TECHNOLOGY_META_BY_ID } from "../data/supply-chains/atlas";
import type { State } from "../state";

function ProvenanceTag({ provenance }: { provenance: Provenance }) {
  return (
    <span className="sc-provenance compact">
      <span className={`sc-status sc-status-${provenance.status}`}>
        {STATUS_LABELS[provenance.status]}
      </span>
      <span className="sc-date">{provenance.date}</span>
      <a
        href={provenance.url}
        target="_blank"
        rel="noreferrer"
        title={`${provenance.scope} (${provenance.locator})`}
      >
        {provenance.locator}
        <ArrowUpRight size={11} aria-hidden="true" />
      </a>
    </span>
  );
}

/* ============ 1. GEOLOGY PARADOXES, FLAG-VS-OWNER & EXPORT CONTROLS ============ */
export function GeologyTruthDeck({
  initialSubTab = "geology",
  focusParadoxId,
  onPatch,
  onSelectCountry,
  onJumpToTech,
}: {
  initialSubTab?: "geology" | "ownership" | "controls";
  focusParadoxId?: string | null;
  onPatch: (patch: Partial<State>) => void;
  onSelectCountry: (country: string) => void;
  onJumpToTech: (techId: string) => void;
}) {
  const [subTab, setSubTab] = useState<"geology" | "ownership" | "controls">(
    initialSubTab,
  );
  const [selectedParadoxId, setSelectedParadoxId] = useState<string>(
    focusParadoxId ?? GEOLOGY_PARADOXES[0].id,
  );
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [ctrlCategory, setCtrlCategory] = useState<string>("all");

  const activeParadox =
    GEOLOGY_PARADOXES.find((p) => p.id === selectedParadoxId) ??
    GEOLOGY_PARADOXES[0];

  const filteredOwnership = useMemo(() => {
    if (ownerFilter === "all") return OWNERSHIP_MATRIX;
    return OWNERSHIP_MATRIX.filter(
      (o) =>
        o.hostCountry.toLowerCase().includes(ownerFilter) ||
        o.ownerHomeCountry.toLowerCase().includes(ownerFilter),
    );
  }, [ownerFilter]);

  const filteredControls = useMemo(() => {
    if (ctrlCategory === "all") return EXPORT_CONTROL_TIMELINE;
    return EXPORT_CONTROL_TIMELINE.filter((e) => e.category === ctrlCategory);
  }, [ctrlCategory]);

  return (
    <section className="wave-e-deck" aria-label="Geology Truth, Corporate Ownership and Export Controls">
      <div className="wave-e-subtabs" role="tablist" aria-label="Truth layer sub-views">
        <button
          role="tab"
          aria-selected={subTab === "geology"}
          className={subTab === "geology" ? "active" : ""}
          onClick={() => setSubTab("geology")}
        >
          <Layers size={14} aria-hidden="true" />
          Geology & Grade Paradoxes ({GEOLOGY_PARADOXES.length})
        </button>
        <button
          role="tab"
          aria-selected={subTab === "ownership"}
          className={subTab === "ownership" ? "active" : ""}
          onClick={() => setSubTab("ownership")}
        >
          <Flag size={14} aria-hidden="true" />
          Flag vs. Corporate Owner ({OWNERSHIP_MATRIX.length})
        </button>
        <button
          role="tab"
          aria-selected={subTab === "controls"}
          className={subTab === "controls" ? "active" : ""}
          onClick={() => setSubTab("controls")}
        >
          <Clock size={14} aria-hidden="true" />
          2023–2026 Controls & Physical Walls ({EXPORT_CONTROL_TIMELINE.length})
        </button>
      </div>

      {subTab === "geology" && (
        <div className="wave-e-paradox-wrap">
          <div className="wave-e-chip-row">
            {GEOLOGY_PARADOXES.map((px) => (
              <button
                key={px.id}
                className={
                  px.id === activeParadox.id ? "wave-e-pill active" : "wave-e-pill"
                }
                onClick={() => setSelectedParadoxId(px.id)}
              >
                {px.title.split(":")[0]}
              </button>
            ))}
          </div>

          <article className="wave-e-card paradox-hero">
            <div className="wave-e-card-head">
              <div>
                <span className="wave-e-kicker">WHY HEADLINE TONNAGE LIES</span>
                <h3>{activeParadox.title}</h3>
              </div>
              <ProvenanceTag provenance={activeParadox.provenance} />
            </div>
            <p className="wave-e-lead">{activeParadox.headline}</p>
            <p className="wave-e-body">{activeParadox.whyTonnageLies}</p>

            <div className="wave-e-callout clarify">
              <strong>
                <Sparkles size={13} aria-hidden="true" /> Rational Clarification
              </strong>
              <p>{activeParadox.misconceptionClarification}</p>
            </div>

            <div className="wave-e-grade-grid">
              {activeParadox.grades.map((g) => (
                <div key={g.gradeLabel} className="wave-e-grade-box">
                  <h4>{g.gradeLabel}</h4>
                  <p className="wave-e-muted">{g.geologyType}</p>
                  <div className="wave-e-kv">
                    <span>Key hubs</span>
                    <p>{g.keyCountries.join(" · ")}</p>
                  </div>
                  <div className="wave-e-kv">
                    <span>End uses</span>
                    <p>{g.endUses}</p>
                  </div>
                  <div className="wave-e-kv">
                    <span>Bottleneck</span>
                    <p>{g.bottleneckNote}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="wave-e-callout warn">
              <strong>
                <AlertTriangle size={13} aria-hidden="true" /> Market & Policy Paradox
              </strong>
              <p>{activeParadox.priceCrashNote}</p>
            </div>

            <div className="wave-e-actions">
              {activeParadox.affectedTechIds.map((tid) => (
                <button
                  key={tid}
                  className="ghost-button compact"
                  onClick={() => onJumpToTech(tid)}
                >
                  Open {TECHNOLOGY_META_BY_ID[tid]?.shortLabel ?? tid} chain
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              ))}
              <button
                className="ghost-button compact"
                onClick={() => {
                  const targetCountry =
                    activeParadox.id === "nickel-class1-vs-class2"
                      ? "Russia"
                      : activeParadox.id === "lithium-triangle-vs-spodumene"
                        ? "Bolivia"
                        : activeParadox.id === "ree-light-vs-heavy"
                          ? "Burma"
                          : "China";
                  onSelectCountry(targetCountry);
                }}
              >
                <Globe2 size={13} aria-hidden="true" />
                Inspect Key Country Dossier
              </button>
            </div>
          </article>
        </div>
      )}

      {subTab === "ownership" && (
        <div className="wave-e-ownership-wrap">
          <div className="wave-e-toolbar">
            <p className="wave-e-muted">
              Mine maps show <strong>host-country flags</strong> — but corporate equity &amp;
              offtake frequently route extraction to a completely different power.
            </p>
            <div className="wave-e-chip-row">
              {[
                ["all", "All 10 Assets"],
                ["china", "Chinese Equity / Offtake"],
                ["congo", "DRC"],
                ["indonesia", "Indonesia"],
                ["argentina", "Argentina / Chile"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  className={ownerFilter === key ? "wave-e-pill active" : "wave-e-pill"}
                  onClick={() => setOwnerFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="wave-e-owner-grid">
            {filteredOwnership.map((ow) => (
              <article key={ow.id} className="wave-e-card owner-card">
                <div className="wave-e-card-head">
                  <div>
                    <span className="wave-e-kicker">{ow.material}</span>
                    <h4>{ow.asset}</h4>
                  </div>
                  <button
                    className="ghost-button compact"
                    onClick={() => onSelectCountry(ow.hostCountry)}
                  >
                    <MapPin size={12} aria-hidden="true" />
                    {ow.hostCountry}
                  </button>
                </div>

                <div className="wave-e-flag-split">
                  <div>
                    <span>Host Flag</span>
                    <strong>{ow.hostCountry}</strong>
                  </div>
                  <ArrowRight size={14} aria-hidden="true" />
                  <div>
                    <span>Corporate Control</span>
                    <strong>{ow.ownerHomeCountry}</strong>
                  </div>
                  <ArrowRight size={14} aria-hidden="true" />
                  <div>
                    <span>Primary Offtake</span>
                    <strong>{ow.primaryOfftakeCountry}</strong>
                  </div>
                </div>

                <p className="wave-e-entity">{ow.controllingEntity}</p>
                <p className="wave-e-body">{ow.flagVsOwnerGap}</p>
                <ProvenanceTag provenance={ow.provenance} />
              </article>
            ))}
          </div>
        </div>
      )}

      {subTab === "controls" && (
        <div className="wave-e-controls-wrap">
          <div className="wave-e-chip-row">
            {[
              ["all", "All Events"],
              ["export-control", "Export Controls"],
              ["sanction-policy", "Statutes & Sanctions"],
              ["ip-control", "Recipe-IP Controls"],
              ["price-crash", "Price-Crash Shocks"],
            ].map(([key, label]) => (
              <button
                key={key}
                className={ctrlCategory === key ? "wave-e-pill active" : "wave-e-pill"}
                onClick={() => setCtrlCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="wave-e-timeline">
            {filteredControls.map((ev) => (
              <article key={ev.id} className={`wave-e-timeline-item cat-${ev.category}`}>
                <div className="wave-e-time-badge">
                  <strong>{ev.yearLabel}</strong>
                  <span>{ev.status}</span>
                </div>
                <div className="wave-e-time-body">
                  <div className="wave-e-card-head">
                    <h4>{ev.title}</h4>
                    <span className="wave-e-kicker">{ev.actor}</span>
                  </div>
                  <p className="wave-e-body">{ev.impact}</p>
                  <div className="wave-e-time-foot">
                    <div className="wave-e-mat-tags">
                      {ev.materials.map((m) => (
                        <span key={m} className="wave-e-mat-tag">
                          {m}
                        </span>
                      ))}
                    </div>
                    <ProvenanceTag provenance={ev.provenance} />
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="wave-e-section-head">
            <h3>Structural Physical &amp; Economic Constraints (Lead Times, Copper Wall, Water &amp; Power)</h3>
            <p className="wave-e-muted">
              Why subsidies alone cannot flip global supply chains overnight.
            </p>
          </div>
          <div className="wave-e-constraints-grid">
            {PHYSICAL_CONSTRAINTS.map((pc) => (
              <article key={pc.id} className="wave-e-card constraint-card">
                <span className="wave-e-kicker">{pc.category.toUpperCase()}</span>
                <h4>{pc.title}</h4>
                <p className="wave-e-metric">{pc.metricDisplay}</p>
                <p className="wave-e-body">{pc.summary}</p>
                <ProvenanceTag provenance={pc.provenance} />
              </article>
            ))}
          </div>
          <div className="wave-e-actions">
            <button
              className="ghost-button compact"
              onClick={() => onPatch({ intelDeck: "stress", intelScope: "global" })}
            >
              <Zap size={13} aria-hidden="true" />
              Run Domino &amp; Dual-Shock Wargame
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ============ 2. DEMAND & BOM SCALE CALCULATOR ============ */
export function ScaleCalculatorDeck({
  initialPresetId = "ai-campus",
  onSelectCountry,
}: {
  initialPresetId?: string;
  onSelectCountry: (country: string) => void;
}) {
  const [presetId, setPresetId] = useState(initialPresetId);
  const preset = SCALE_PRESETS.find((p) => p.id === presetId) ?? SCALE_PRESETS[0];
  const [scaleValue, setScaleValue] = useState(preset.defaultValue);
  const [mixPct, setMixPct] = useState(preset.defaultMixPct ?? 45);

  const selectPreset = (id: string) => {
    const next = SCALE_PRESETS.find((p) => p.id === id) ?? SCALE_PRESETS[0];
    setPresetId(next.id);
    setScaleValue(next.defaultValue);
    if (next.defaultMixPct !== undefined) setMixPct(next.defaultMixPct);
  };

  const result = useMemo(
    () => computeScaleDemand(presetId, scaleValue, mixPct),
    [presetId, scaleValue, mixPct],
  );

  return (
    <section className="wave-e-deck" aria-label="Demand and BOM Scale Calculator">
      <div className="wave-e-firewall-banner">
        <Calculator size={15} aria-hidden="true" />
        <span>{result.firewallNotice}</span>
      </div>

      <div className="wave-e-chip-row">
        {SCALE_PRESETS.map((p) => (
          <button
            key={p.id}
            className={p.id === preset.id ? "wave-e-pill active" : "wave-e-pill"}
            onClick={() => selectPreset(p.id)}
          >
            {p.shortLabel}
          </button>
        ))}
      </div>

      <div className="wave-e-card scale-controls-card">
        <div className="wave-e-card-head">
          <div>
            <span className="wave-e-kicker">{preset.label}</span>
            <h3>{preset.headline}</h3>
          </div>
          {result.highestPinch && (
            <div className="wave-e-pinch-pill">
              <span>Sharpest Pinch</span>
              <strong>
                {result.highestPinch.materialLabel.split(" (")[0]} ·{" "}
                {result.highestPinch.pctOfWorldAnnual}% world/yr
              </strong>
            </div>
          )}
        </div>
        <p className="wave-e-muted">{preset.description}</p>

        <div className="wave-e-sliders">
          <label className="wave-e-slider-field">
            <span>
              Deployment Scale: <strong>{scaleValue.toLocaleString("en-US")} {preset.unitLabel}</strong>
            </span>
            <input
              type="range"
              min={preset.min}
              max={preset.max}
              step={preset.step}
              value={scaleValue}
              onChange={(e) => setScaleValue(Number(e.target.value))}
            />
          </label>
          {preset.hasMixSlider && (
            <label className="wave-e-slider-field">
              <span>
                {preset.mixLabel}: <strong>{mixPct}% NMC811</strong> / <strong>{100 - mixPct}% LFP</strong>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={mixPct}
                onChange={(e) => setMixPct(Number(e.target.value))}
              />
            </label>
          )}
        </div>
      </div>

      <div className="wave-e-scale-grid">
        {result.rows.map((row) => {
          const pct = row.pctOfWorldAnnual ?? 0;
          const barWidth = Math.min(100, Math.max(2, pct));
          const isSevere = pct >= 10;
          return (
            <article key={`${row.materialId}-${row.materialLabel}`} className="wave-e-card scale-row-card">
              <div className="wave-e-card-head">
                <h4>{row.materialLabel}</h4>
                <strong className="wave-e-qty">
                  {row.requiredTonnes >= 100
                    ? `${Math.round(row.requiredTonnes).toLocaleString("en-US")} t`
                    : `${row.requiredTonnes.toLocaleString("en-US", { maximumFractionDigits: 2 })} t`}
                </strong>
              </div>
              <p className="wave-e-formula">{row.unitFormula}</p>
              {row.pctOfWorldAnnual !== null && (
                <div className="wave-e-bar-wrap">
                  <div className="wave-e-bar-head">
                    <span>Share of 2025 world annual supply</span>
                    <strong className={isSevere ? "danger" : ""}>
                      {row.pctOfWorldAnnual}%
                    </strong>
                  </div>
                  <div className="wave-e-bar-track">
                    <div
                      className={`wave-e-bar-fill ${isSevere ? "danger" : ""}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              )}
              <p className="wave-e-body">
                <strong>Chokepoint:</strong> {row.dominantChokepoint}. {row.impliedAssetsNote}.
              </p>
              <div className="wave-e-time-foot">
                <a href={row.sourceUrl} target="_blank" rel="noreferrer" className="wave-e-src-link">
                  {row.sourceTitle}
                  <ArrowUpRight size={11} aria-hidden="true" />
                </a>
                {row.dominantChokepoint.includes("China") && (
                  <button
                    className="ghost-button compact"
                    onClick={() => onSelectCountry("China")}
                  >
                    China Dossier
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ============ 3. UNIFIED CLICK-ANY-COUNTRY MATERIAL DOSSIER ============ */
const DOSSIER_SPOTLIGHT_COUNTRIES = [
  "China",
  "United States",
  "Russia",
  "Ukraine",
  "Indonesia",
  "Bolivia",
  "Chile",
  "Argentina",
  "Australia",
  "Canada",
  "Democratic Republic of the Congo",
  "Morocco",
  "Kazakhstan",
  "Japan",
  "India",
  "France",
  "Norway",
];

export function UnifiedCountryDossierDeck({
  country,
  onSelectCountry,
  onSimulateShock,
  onJumpToStage,
  onFocusChampion,
}: {
  country: string;
  onSelectCountry: (country: string) => void;
  onSimulateShock: (country: string) => void;
  onJumpToStage: (techId: string, variantId: string, stageId: string) => void;
  onFocusChampion: (championId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const allCountries = useMemo(() => allDossierCountries(), []);
  const dossier = useMemo(() => buildCountryDossier(country), [country]);

  const matchingCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return allCountries
      .filter((c) => c.toLowerCase().includes(q))
      .slice(0, 8);
  }, [allCountries, search]);

  return (
    <section className="wave-e-deck" aria-label={`Unified Country Material Dossier for ${dossier.country}`}>
      <div className="wave-e-country-bar">
        <div className="wave-e-search-box">
          <Search size={14} aria-hidden="true" />
          <input
            type="text"
            placeholder="Jump to any country (Russia, Ukraine, Bolivia, Morocco, Kazakhstan...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {matchingCountries.length > 0 && (
            <div className="wave-e-search-pop">
              {matchingCountries.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    onSelectCountry(c);
                    setSearch("");
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="wave-e-chip-row">
          {DOSSIER_SPOTLIGHT_COUNTRIES.map((c) => (
            <button
              key={c}
              className={c === dossier.country ? "wave-e-pill active" : "wave-e-pill"}
              onClick={() => onSelectCountry(c)}
            >
              {c === "Democratic Republic of the Congo" ? "DRC" : c}
            </button>
          ))}
        </div>
      </div>

      <article className="wave-e-card dossier-hero">
        <div className="wave-e-card-head">
          <div>
            <span className="wave-e-kicker">UNIFIED COUNTRY DEPENDENCY DOSSIER · 15 CHAINS · 45 MATERIALS</span>
            <h3>{dossier.executiveHeadline}</h3>
          </div>
          <button
            className="primary-button compact"
            onClick={() => onSimulateShock(dossier.country)}
          >
            <Zap size={13} aria-hidden="true" />
            Simulate Removing {dossier.country}
          </button>
        </div>
        <p className="wave-e-body">{dossier.executiveSummary}</p>

        {dossier.specialNuanceNote && (
          <div className="wave-e-callout clarify">
            <strong>
              <Sparkles size={13} aria-hidden="true" /> Grade, Geology &amp; Strategic Nuance
            </strong>
            <p>{dossier.specialNuanceNote}</p>
          </div>
        )}

        <div className="wave-e-kpi-strip">
          <div>
            <span>Stage Exposures</span>
            <strong>{dossier.stageExposures.length}</strong>
          </div>
          <div>
            <span>&gt;65% CRMA Breaches</span>
            <strong className={dossier.crmaBreachCount > 0 ? "danger" : ""}>
              {dossier.crmaBreachCount}
            </strong>
          </div>
          <div>
            <span>USGS Mineral Rows</span>
            <strong>{dossier.mineralHoldings.length}</strong>
          </div>
          <div>
            <span>Named Facilities</span>
            <strong>{dossier.facilities.length}</strong>
          </div>
          <div>
            <span>Hidden Champions</span>
            <strong>{dossier.hiddenChampions.length}</strong>
          </div>
        </div>
      </article>

      <div className="wave-e-dossier-grid">
        <article className="wave-e-card">
          <h4>
            <ShieldAlert size={14} aria-hidden="true" /> Supply-Chain Stage Chokepoints ({dossier.stageExposures.length})
          </h4>
          {dossier.stageExposures.length === 0 ? (
            <p className="wave-e-muted">
              No top-producer stage percentage rows reported for {dossier.country}; inspect USGS minerals or strategic nuance notes.
            </p>
          ) : (
            <ul className="wave-e-list">
              {dossier.stageExposures.slice(0, 10).map((ex, i) => (
                <li key={`${ex.technologyId}-${ex.stageId}-${i}`}>
                  <button
                    className="wave-e-list-btn"
                    onClick={() =>
                      onJumpToStage(
                        ex.technologyId,
                        TECHNOLOGY_META_BY_ID[ex.technologyId]?.defaultVariantId ?? "nmc",
                        ex.stageId,
                      )
                    }
                  >
                    <div>
                      <strong>
                        {ex.techLabel} S{ex.stageOrder} · {ex.stageShortName}
                      </strong>
                      <span>{ex.subsegmentLabel}</span>
                    </div>
                    <em className={ex.breachesCrma ? "danger" : ""}>
                      {ex.sharePct.toFixed(1)}%
                    </em>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="wave-e-card">
          <h4>
            <Globe2 size={14} aria-hidden="true" /> USGS MCS 2026 Mineral Holdings ({dossier.mineralHoldings.length})
          </h4>
          {dossier.mineralHoldings.length === 0 ? (
            <p className="wave-e-muted">
              No primary country-level tonnage rows listed in USGS MCS 2026 top tables for {dossier.country}.
            </p>
          ) : (
            <ul className="wave-e-list">
              {dossier.mineralHoldings.slice(0, 10).map((mh, i) => (
                <li key={`${mh.materialId}-${mh.measure}-${i}`} className="wave-e-static-row">
                  <div>
                    <strong>
                      {mh.materialName} ({mh.symbol})
                    </strong>
                    <span>
                      {mh.measure === "identified-resources"
                        ? "Measured & indicated resources"
                        : mh.measure}{" "}
                      ({mh.year})
                    </span>
                  </div>
                  <div className="wave-e-right">
                    <strong>{mh.displayValue}</strong>
                    {mh.worldSharePct !== null && (
                      <span>{mh.worldSharePct}% world</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        {dossier.hiddenChampions.length > 0 && (
          <article className="wave-e-card">
            <h4>
              <Crown size={14} aria-hidden="true" /> Headquartered Hidden Champions ({dossier.hiddenChampions.length})
            </h4>
            <ul className="wave-e-list">
              {dossier.hiddenChampions.map((hc) => (
                <li key={hc.id}>
                  <button
                    className="wave-e-list-btn"
                    onClick={() => onFocusChampion(hc.id)}
                  >
                    <div>
                      <strong>{hc.company}</strong>
                      <span>
                        {hc.publicIdentity} → {hc.secretChokepoint}
                      </span>
                    </div>
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </article>
        )}

        {(dossier.hostedOwnership.length > 0 ||
          dossier.foreignControlledOwnership.length > 0) && (
          <article className="wave-e-card">
            <h4>
              <Flag size={14} aria-hidden="true" /> Flag vs. Corporate Ownership Links
            </h4>
            <ul className="wave-e-list">
              {dossier.hostedOwnership.map((o) => (
                <li key={o.id} className="wave-e-static-row">
                  <div>
                    <strong>Hosted: {o.asset}</strong>
                    <span>
                      Owner: {o.controllingEntity} ({o.ownerHomeCountry}) → Offtake: {o.primaryOfftakeCountry}
                    </span>
                  </div>
                </li>
              ))}
              {dossier.foreignControlledOwnership.map((o) => (
                <li key={`ext-${o.id}`} className="wave-e-static-row">
                  <div>
                    <strong>Foreign Control: {o.asset} ({o.hostCountry})</strong>
                    <span>{o.controllingEntity} · {o.material}</span>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        )}

        {dossier.facilities.length > 0 && (
          <article className="wave-e-card">
            <h4>
              <Factory size={14} aria-hidden="true" /> Named Facilities ({dossier.facilities.length})
            </h4>
            <ul className="wave-e-list">
              {dossier.facilities.slice(0, 8).map((f) => (
                <li key={f.atlasKey} className="wave-e-static-row">
                  <div>
                    <strong>{f.name}</strong>
                    <span>
                      {f.company} · {f.techShortLabel} · {f.productForm}
                    </span>
                  </div>
                  <Building2 size={13} aria-hidden="true" />
                </li>
              ))}
            </ul>
          </article>
        )}

        {dossier.controlEvents.length > 0 && (
          <article className="wave-e-card">
            <h4>
              <Clock size={14} aria-hidden="true" /> Related Export Controls &amp; Policy Events
            </h4>
            <ul className="wave-e-list">
              {dossier.controlEvents.slice(0, 6).map((ev) => (
                <li key={ev.id} className="wave-e-static-row">
                  <div>
                    <strong>
                      {ev.yearLabel}: {ev.title}
                    </strong>
                    <span>{ev.impact}</span>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </section>
  );
}
