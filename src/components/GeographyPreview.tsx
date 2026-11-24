import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { formatValue, materialById, measureNames, sourceById } from "../data";
import { siteKind, siteKindLabel } from "../data/geography.mjs";
import type { Measure, Site, Statistic } from "../types";

export type Preview =
  | { kind: "site"; sites: Site[] }
  | {
      kind: "country";
      country: string;
      material: string;
      measure: Measure;
      row?: Statistic;
    };

export function GeographyPreview({
  id,
  preview,
  x,
  y,
}: {
  id?: string;
  preview: Preview | null;
  x: number;
  y: number;
}) {
  const card = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const element = card.current;
    const parent = element?.offsetParent as HTMLElement | null;
    if (!element || !parent || !preview) return;
    const margin = 8;
    const left = Math.max(
      margin,
      Math.min(
        parent.clientWidth - element.offsetWidth - margin,
        x - element.offsetWidth / 2,
      ),
    );
    const top = Math.max(
      margin,
      Math.min(
        parent.clientHeight - element.offsetHeight - margin,
        y - element.offsetHeight - 8,
      ),
    );
    setPlaced({ left, top });
  }, [preview, x, y]);
  if (!preview) return null;
  if (preview.kind === "site") {
    const [first] = preview.sites;
    const kind = siteKind(first.type);
    return (
      <div
        ref={card}
        id={id}
        className="geography-preview"
        role="tooltip"
        style={placed}
      >
        <span className="preview-eyebrow">
          {preview.sites.length > 1
            ? `${preview.sites.length} grouped records`
            : siteKindLabel[kind]}
        </span>
        <strong>
          {preview.sites.length > 1 ? "Records at this map scale" : first.name}
        </strong>
        {preview.sites.length > 1 ? (
          <p>
            {preview.sites
              .slice(0, 3)
              .map((site) => site.name)
              .join(" · ")}
            {preview.sites.length > 3
              ? ` · +${preview.sites.length - 3} more`
              : ""}
          </p>
        ) : (
          <>
            <p>{first.country}</p>
            <p className="preview-caveat">
              Historical inventory; current operation is not verified.
            </p>
            <dl>
              <div>
                <dt>Historical record status</dt>
                <dd>{first.historicalStatus}</dd>
              </div>
              <div>
                <dt>Coordinates</dt>
                <dd>
                  {Math.abs(first.lat).toFixed(3)}°{first.lat < 0 ? "S" : "N"},{" "}
                  {Math.abs(first.lon).toFixed(3)}°{first.lon < 0 ? "W" : "E"}
                </dd>
              </div>
              <div>
                <dt>Materials</dt>
                <dd>
                  {first.materials
                    .map((id) => materialById[id]?.name ?? id)
                    .join(", ")}
                </dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{sourceById[first.source]?.publisher ?? first.source}</dd>
              </div>
            </dl>
          </>
        )}
        {preview.sites.length > 1 && (
          <small>
            Historical inventory; current operation is not verified. Select to
            inspect every member.
          </small>
        )}
      </div>
    );
  }
  const material = materialById[preview.material];
  const rowSource = preview.row ? sourceById[preview.row.source] : undefined;
  return (
    <div
      ref={card}
      id={id}
      className="geography-preview"
      role="tooltip"
      style={placed}
    >
      <span className="preview-eyebrow">Country evidence</span>
      <strong>{preview.country}</strong>
      <p>
        {material?.name ?? preview.material} · {measureNames[preview.measure]}
      </p>
      {preview.row ? (
        <dl>
          <div>
            <dt>Reported value</dt>
            <dd>{formatValue(preview.row)}</dd>
          </div>
          <div>
            <dt>Reference</dt>
            <dd>
              {preview.row.year} · {preview.row.qualifier || "reported"}
            </dd>
          </div>
          <div>
            <dt>Basis</dt>
            <dd>{preview.row.basis}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>
              {rowSource?.publisher ?? preview.row.source}
              {rowSource?.title ? ` · ${rowSource.title}` : ""}
              {rowSource?.date ? ` · ${rowSource.date}` : ""}
            </dd>
          </div>
          {preview.row.note && (
            <div>
              <dt>Source note</dt>
              <dd>{preview.row.note}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p>No reviewed {measureNames[preview.measure].toLowerCase()} record.</p>
      )}
    </div>
  );
}

export function SiteGroupPopover({
  sites,
  x,
  y,
  selected,
  onSite,
  onClose,
}: {
  sites: Site[];
  x: number;
  y: number;
  selected?: string | null;
  onSite: (id: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const [placed, setPlaced] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const element = dialog.current;
    const parent = element?.offsetParent as HTMLElement | null;
    if (!element || !parent || !sites.length) return;
    const margin = 8;
    setPlaced({
      left: Math.max(
        margin,
        Math.min(
          parent.clientWidth - element.offsetWidth - margin,
          x - element.offsetWidth / 2,
        ),
      ),
      top: Math.max(
        margin,
        Math.min(
          parent.clientHeight - element.offsetHeight - margin,
          y - element.offsetHeight / 2,
        ),
      ),
    });
  }, [sites, x, y]);
  useEffect(() => {
    dialog.current
      ?.querySelector<HTMLButtonElement>("[data-group-member]")
      ?.focus();
  }, [sites]);
  if (!sites.length) return null;
  return (
    <section
      ref={dialog}
      className="site-group-popover"
      role="dialog"
      aria-modal="false"
      aria-label={`${sites.length} grouped records at this map scale`}
      style={placed}
    >
      <header>
        <div>
          <span className="preview-eyebrow">Map grouping</span>
          <strong>{sites.length} records at this scale</strong>
        </div>
        <button aria-label="Close grouped site list" onClick={onClose}>
          <X size={15} />
        </button>
      </header>
      <div className="site-group-list">
        {sites.map((site) => (
          <button
            key={site.id}
            data-group-member
            className={site.id === selected ? "selected" : ""}
            onClick={() => {
              onSite(site.id);
            }}
          >
            <i className={`site-symbol ${siteKind(site.type)}`} />
            <span>
              <strong>{site.name}</strong>
              <small>
                {site.country} · {siteKindLabel[siteKind(site.type)]}
              </small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
