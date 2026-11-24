import { useId } from "react";
import type { KeyboardEvent } from "react";

/** A representative planar repeat unit, shared by both reference chemistries.
 * Electrolyte occupies pore space across both electrodes and the separator.
 * Geometry and particle marks are illustrative, with no quantitative encoding.
 */
export function BatteryCell({
  active,
  onSelect,
}: {
  active: string;
  onSelect: (component: string) => void;
}) {
  const id = useId();
  const part = (component: string, name: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": `Cell cross-section: inspect ${name}`,
    "aria-pressed": active === component,
    className: `cell-part ${active === component ? "selected" : ""}`,
    onClick: () => onSelect(component),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(component);
      }
    },
  });
  return (
    <figure className="battery-cell">
      <svg
        viewBox="0 0 360 226"
        role="group"
        aria-label="Illustrative shared planar cell cross-section"
      >
        <defs>
          <pattern
            id={`${id}-anode`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="12"
              cy="12"
              r="8"
              fill="#667572"
              stroke="#b4bfad"
              strokeWidth="1"
            />
          </pattern>
          <pattern
            id={`${id}-cathode`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="12"
              cy="12"
              r="8"
              fill="#8e9c70"
              stroke="#d5ddb9"
              strokeWidth="1"
            />
          </pattern>
          <pattern
            id={`${id}-separator`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0 0V8" stroke="#cad4cc" strokeWidth="3" />
          </pattern>
        </defs>
        <rect
          x="46"
          y="55"
          width="268"
          height="106"
          rx="2"
          className={`cell-liquid ${active === "electrolyte" ? "selected" : ""}`}
        />
        <g {...part("collectors", "current collectors")}>
          <rect
            className="cell-region"
            x="28"
            y="51"
            width="18"
            height="114"
            fill="#bd956e"
          />
          <rect
            className="cell-region"
            x="314"
            y="51"
            width="18"
            height="114"
            fill="#b2bbb5"
          />
          <path d="M37 51V35H64M323 51V35H295" />
          <text x="69" y="39">
            Cu
          </text>
          <text x="290" y="39" textAnchor="end">
            Al
          </text>
          <text x="180" y="17" textAnchor="middle">
            Current collectors
          </text>
          <rect
            x="112"
            y="0"
            width="136"
            height="28"
            fill="transparent"
            stroke="none"
          />
        </g>
        <g {...part("anode", "anode")}>
          <rect
            className="cell-region"
            x="46"
            y="55"
            width="112"
            height="106"
            fill={`url(#${id}-anode)`}
          />
          <path d="M100 161V177" />
          <text x="100" y="194" textAnchor="middle">
            Anode (−)
          </text>
        </g>
        <g {...part("separator", "separator")}>
          <rect
            className="cell-region"
            x="158"
            y="55"
            width="44"
            height="106"
            fill={`url(#${id}-separator)`}
          />
          <path d="M180 55V39" />
          <text x="180" y="34" textAnchor="middle">
            Separator
          </text>
        </g>
        <g {...part("cathode", "cathode")}>
          <rect
            className="cell-region"
            x="202"
            y="55"
            width="112"
            height="106"
            fill={`url(#${id}-cathode)`}
          />
          <path d="M258 161V177" />
          <text x="258" y="194" textAnchor="middle">
            Cathode (+)
          </text>
        </g>
        <g {...part("electrolyte", "electrolyte in the pores")}>
          <path className="cell-pore-callout" d="M152 121H164V204H180" />
          <circle cx="152" cy="121" r="4" fill="#7fc5d1" stroke="#d9f1f3" />
          <rect
            x="85"
            y="201"
            width="240"
            height="25"
            rx="3"
            fill="#112c34"
            stroke="none"
          />
          <text x="205" y="218" textAnchor="middle">
            Electrolyte · fills pore space
          </text>
        </g>
      </svg>
      <figcaption>
        Illustrative planar cell section shared by both designs. Not to scale;
        no mass or thickness encoded. Chemistry does not determine cell shape.
      </figcaption>
    </figure>
  );
}
