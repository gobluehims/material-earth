import type { KeyboardEvent } from "react";
import type { Component } from "../types";
import {
  DIAGRAM_SIZE,
  INSTRUMENT_META,
  renderAnatomyInstrument,
} from "./iso/diagrams";
import "./iso/iso.css";

export function Diagram({
  family,
  components,
  active,
  onSelect,
  variant,
}: {
  family: string;
  components: Component[];
  active: string;
  onSelect: (id: string) => void;
  variant: string;
}) {
  const activeComponent =
    components.find((component) => component.id === active) ?? components[0];
  const ids = components.map((component) => component.id);
  const meta = INSTRUMENT_META[family] ?? {
    fig: "Fig",
    title: "Schematic bench",
  };

  const bind = (id: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": `Inspect ${components.find((c) => c.id === id)?.name ?? id}`,
    "aria-pressed": active === id,
    onClick: () => onSelect(id),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(id);
      }
    },
    className: `iso-interactive diagram-part ${active === id ? "active" : ""}`,
  });

  return (
    <figure className="component-diagram iso">
      <div className="iso-card">
        <div className="iso-corners" aria-hidden="true">
          <span className="iso-corner" data-corner="fig">
            {meta.fig}
          </span>
          <span className="iso-corner" data-corner="title">
            {meta.title}
          </span>
          <span className="iso-corner" data-corner="hint">
            Select part
          </span>
          <span className="iso-corner" data-corner="readout">
            {activeComponent?.name ?? ""}
          </span>
        </div>
        <svg
          className="iso-svg"
          viewBox={`0 0 ${DIAGRAM_SIZE.width} ${DIAGRAM_SIZE.height}`}
          role="group"
          aria-label={`${family} isometric component instrument. Select a physical assembly to inspect its materials.`}
        >
          {renderAnatomyInstrument({
            family,
            variant,
            ids,
            active,
            bind,
          })}
        </svg>
      </div>
      <figcaption>Representative design · Illustrative geometry</figcaption>
    </figure>
  );
}
