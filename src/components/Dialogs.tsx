import { useEffect, useMemo, useRef, useState } from "react";
import { X, Search, ArrowUpRight, ChevronRight, BookOpen } from "lucide-react";
import {
  data,
  materialById,
  variantEntries,
  sourceById,
  allSources,
  useEntries,
  canonicalCountry,
} from "../data";
import type { Action } from "../state";
import type { Dispatch } from "react";
export function Modal({
  title,
  onClose,
  children,
  drawer = false,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  drawer?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const d = ref.current;
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={["dialog", drawer && "source-drawer", className]
        .filter(Boolean)
        .join(" ")}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-heading">
        <h2>{title}</h2>
        <button
          onClick={onClose}
          className="icon-button"
          aria-label={`Close ${title}`}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function SourceDrawer({
  ids,
  onClose,
}: {
  ids: string[];
  onClose: () => void;
}) {
  const [all, setAll] = useState(!ids.length);
  const chosen = all
    ? allSources
    : [...new Set(ids)].map((id) => sourceById[id]).filter(Boolean);
  return (
    <Modal title="Behind the evidence" onClose={onClose} drawer>
      <div className="source-intro">
        <BookOpen size={22} />
        <p>
          Every map tells a dated story. Follow the source, reporting period,
          and transformation behind this selection.
        </p>
      </div>
      <div className="source-dates">
        <div>
          <span>Commodity snapshot retrieved</span>
          <strong>{data.meta.snapshotDate}</strong>
        </div>
        <div>
          <span>Commodity edition</span>
          <strong>MCS 2026 · v1.3</strong>
        </div>
        <div>
          <span>Local snapshot revision</span>
          <strong>{data.meta.revision}</strong>
        </div>
      </div>
      <div className="variant-tabs">
        <button
          className={!all ? "active" : ""}
          disabled={!ids.length}
          onClick={() => setAll(false)}
        >
          This selection
        </button>
        <button className={all ? "active" : ""} onClick={() => setAll(true)}>
          Source inventory ({allSources.length})
        </button>
      </div>
      <div className="source-list">
        {chosen.map((s) => (
          <article key={s.id}>
            <div className="source-publisher">{s.publisher}</div>
            <h3>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.title}
                <ArrowUpRight size={15} />
              </a>
            </h3>
            <dl>
              <dt>Source date</dt>
              <dd>{s.date}</dd>
              <dt>Reporting period</dt>
              <dd>{s.period}</dd>
              <dt>Coverage</dt>
              <dd>{s.scope}</dd>
              <dt>Reuse</dt>
              <dd>{s.license}</dd>
            </dl>
            <p>{s.notes}</p>
          </article>
        ))}
      </div>
      <div className="coverage-notes">
        <h3>Coverage & scientific limits</h3>
        <ul>
          {data.meta.limitations.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <a href="/data/snapshot.json" download>
          Download the commodity & relationship snapshot{" "}
          <ArrowUpRight size={14} />
        </a>
        <p>
          The battery design study has its own dated model. Its CSV/JSON exports
          include quantities, assumptions and source records.
        </p>
      </div>
    </Modal>
  );
}
type Kind =
  "all" | "technology" | "component" | "material" | "country" | "site";
type SearchAction = Exclude<Action, { type: "restore" | "patch" }>;
type Result = {
  key: string;
  kind: Kind;
  name: string;
  detail: string;
} & ({ actions: SearchAction[] } | { study: "battery" | "motor" });
export function SearchDialog({
  onSelect,
  onBatteryStudy,
  onMotorExplainer,
  onClose,
  initial = "",
  kind: initialKind = "all",
}: {
  onSelect: (...actions: SearchAction[]) => void;
  onBatteryStudy: () => void;
  onMotorExplainer?: () => void;
  onClose: () => void;
  initial?: string;
  kind?: Kind;
}) {
  const [query, setQuery] = useState(initial),
    [kind, setKind] = useState<Kind>(initialKind);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const results = useMemo<Result[]>(
    () => [
      {
        key: "battery-design-study",
        kind: "technology",
        name: "NMC811 vs LFP battery design study",
        detail:
          "Argonne Table 12 · Compare battery materials and country evidence",
        study: "battery",
      },
      {
        key: "traction-motor-3d",
        kind: "technology",
        name: "Permanent-magnet traction motor · 3D cutaway",
        detail:
          "Interactive 3D cutaway · Spin rotor, stator field & material links",
        study: "motor",
      },
      ...variantEntries.map<Result>(({ tech, variant }) => ({
        key: variant.id,
        kind: "technology" as const,
        name: variant.name,
        detail: `${tech.name} · ${variant.label}`,
        actions: [{ type: "variant", id: variant.id }],
      })),
      ...variantEntries.flatMap(({ variant }) =>
        variant.components.map<Result>((c) => ({
          key: variant.id + c.id,
          kind: "component" as const,
          name: c.name,
          detail: variant.name,
          actions: [
            { type: "variant", id: variant.id },
            { type: "component", id: c.id },
          ],
        })),
      ),
      ...data.materials.map<Result>((m) => ({
        key: m.id,
        kind: "material" as const,
        name: m.name,
        detail: `${m.symbol} · ${m.kind}`,
        actions: [{ type: "material", id: m.id }],
      })),
      ...Array.from(
        new Set([
          ...data.statistics.map((s) => s.country),
          ...data.sites.map((s) => canonicalCountry(s.country)),
        ]),
      )
        .filter((s) => !["Other countries", "World total", ""].includes(s))
        .sort()
        .map<Result>((name) => ({
          key: name,
          kind: "country" as const,
          name,
          detail: "Explore documented contributions",
          actions: [{ type: "country", name }],
        })),
      ...data.sites.map<Result>((s) => ({
        key: s.id,
        kind: "site" as const,
        name: s.name,
        detail: `${s.country} · ${s.type} · historical · ${s.materials.map((id) => materialById[id]?.name).join(", ")}`,
        actions: [{ type: "site", id: s.id }],
      })),
    ],
    [],
  );
  const filtered = results.filter(
    (r) =>
      (kind === "all" || kind === r.kind) &&
      `${r.name} ${r.detail}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Modal title="Explore the connections" onClose={onClose}>
      <label className="search-field">
        <Search size={19} />
        <input
          ref={input}
          placeholder="Search technologies, materials, countries, sites…"
          aria-label="Search all records"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <kbd>esc</kbd>
      </label>
      <div className="filter-tabs">
        {(
          [
            "all",
            "technology",
            "component",
            "material",
            "country",
            "site",
          ] as Kind[]
        ).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={kind === k ? "active" : ""}
          >
            {
              {
                all: "All",
                technology: "Technologies",
                component: "Components",
                material: "Materials",
                country: "Countries",
                site: "Sites",
              }[k]
            }
          </button>
        ))}
      </div>
      <p className="result-count">
        {filtered.length} matching{" "}
        {filtered.length === 1 ? "record" : "records"}
        {filtered.length > 80
          ? " · Refine your search to see beyond the first 80."
          : ""}
      </p>
      <div className="search-results">
        {filtered.slice(0, 80).map((r) => (
          <button
            key={r.kind + r.key}
            onClick={() => {
              onClose();
              if ("actions" in r) onSelect(...r.actions);
              else if (r.study === "motor") onMotorExplainer?.();
              else onBatteryStudy();
            }}
          >
            <span className="result-kind">{r.kind}</span>
            <div>
              <strong>{r.name}</strong>
              <span>{r.detail}</span>
            </div>
            <ChevronRight size={16} />
          </button>
        ))}
        {!filtered.length && (
          <p className="empty">
            No matching records in the local snapshot. Try a material name,
            country, or technology.
          </p>
        )}
      </div>
    </Modal>
  );
}
export function UsedInDialog({
  material,
  dispatch,
  onClose,
}: {
  material: string;
  dispatch: Dispatch<Action>;
  onClose: () => void;
}) {
  const entries = useEntries(material);
  return (
    <Modal
      title={`Where ${materialById[material].name.toLowerCase()} is used`}
      onClose={onClose}
    >
      <p className="dialog-description">
        Documented relationships in this catalogue. Select a design to inspect
        the relevant component.
      </p>
      <div className="search-results">
        {entries.map(({ tech, variant }) => (
          <button
            key={variant.id}
            onClick={() => {
              const c = variant.components.find((c) =>
                c.materials.some((r) => r.material === material),
              )!;
              dispatch({ type: "variant", id: variant.id });
              dispatch({ type: "component", id: c.id });
              dispatch({ type: "material", id: material });
              dispatch({ type: "patch", patch: { view: "surface" } });
              onClose();
            }}
          >
            <span className="result-kind">{tech.name}</span>
            <div>
              <strong>{variant.name}</strong>
              <span>
                {variant.components
                  .filter((c) =>
                    c.materials.some((r) => r.material === material),
                  )
                  .map((c) => c.name)
                  .join(", ")}
              </span>
            </div>
            <ChevronRight size={16} />
          </button>
        ))}
        {!entries.length && (
          <p className="empty">
            No component relationships are included for this material.
          </p>
        )}
      </div>
    </Modal>
  );
}
export function SitesDialog({
  material,
  onSite,
  onClose,
}: {
  material: string;
  onSite: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const sites = data.sites.filter(
    (s) =>
      s.materials.includes(material) &&
      `${s.name} ${s.country} ${s.type}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <Modal
      title={`${materialById[material].name} · documented sites`}
      onClose={onClose}
    >
      <p className="dialog-description">
        Historical MRDS records, with unchanged source coordinates. Current
        operation and recoverable supply are not verified. The count is not a
        measure of abundance.
      </p>
      <label className="search-field">
        <Search size={18} />
        <input
          aria-label="Filter documented sites"
          placeholder="Filter site, country or record type"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p className="result-count">
        {sites.length} {sites.length === 1 ? "record" : "records"} in the
        curated subset
      </p>
      <div className="search-results">
        {sites.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              onSite(s.id);
              onClose();
            }}
          >
            <span className="result-kind">{s.type}</span>
            <div>
              <strong>{s.name}</strong>
              <span>
                {s.country} · {s.lat.toFixed(3)}°, {s.lon.toFixed(3)}° ·{" "}
                {s.historicalStatus}
              </span>
            </div>
            <ChevronRight size={16} />
          </button>
        ))}
        {!sites.length && (
          <p className="empty">
            No documented sites are included for this material. For manufactured
            materials, explore their constituents.
          </p>
        )}
      </div>
    </Modal>
  );
}
