import type { Component } from "../types";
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
  const button = (id: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": `Inspect ${components.find((c) => c.id === id)?.name ?? id}`,
    "aria-pressed": active === id,
    onClick: () => onSelect(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(id);
      }
    },
    className: `diagram-part ${active === id ? "active" : ""}`,
  });
  const ids = components.map((c) => c.id);
  const first = ids[0];
  return (
    <figure className="component-diagram">
      <svg
        viewBox="0 0 320 218"
        role="group"
        aria-label={`${family} component illustration. Select a labelled component.`}
      >
        <defs>
          <linearGradient id="metal" x1="0" x2="1">
            <stop stopColor="#24333c" />
            <stop offset=".43" stopColor="#a1b1b0" />
            <stop offset=".66" stopColor="#5e737a" />
            <stop offset="1" stopColor="#28363f" />
          </linearGradient>
          <linearGradient id="sage" x1="0" x2="1" y2="1">
            <stop stopColor="#bdcda5" />
            <stop offset="1" stopColor="#50665d" />
          </linearGradient>
          <linearGradient id="copper" x1="0" x2="1" y2="1">
            <stop stopColor="#f0be92" />
            <stop offset="1" stopColor="#74594d" />
          </linearGradient>
          <pattern
            id="particles"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="3" r="1.5" fill="#849395" />
          </pattern>
        </defs>
        {family === "batteries" ? (
          <>
            {[
              {
                id: "cathode",
                y: 30,
                fill: "url(#sage)",
                label: "Cathode (+)",
              },
              { id: "separator", y: 66, fill: "#a9bac3", label: "Separator" },
              {
                id: "electrolyte",
                y: 102,
                fill: "#607f86",
                label: "Electrolyte",
              },
              { id: "anode", y: 138, fill: "#34444c", label: "Anode (−)" },
              {
                id: "collectors",
                y: 174,
                fill: "url(#copper)",
                label: "Collectors",
              },
            ].map(({ id, y, fill, label }) => (
              <g key={id} {...button(id)}>
                <path
                  d={`M34 ${y + 8} L104 ${y - 13} L179 ${y + 9} L105 ${y + 32} Z`}
                  fill={fill}
                  stroke={active === id ? "#dceabb" : "#7b8e8d"}
                  strokeWidth={active === id ? 2 : 1}
                />
                <path
                  d={`M34 ${y + 8}V${y + 15}L105 ${y + 39}L179 ${y + 16}V${y + 9}L105 ${y + 32}Z`}
                  fill={id === "collectors" ? "#755446" : "#26383a"}
                  stroke="#566765"
                  strokeWidth=".5"
                />
                {id === "anode" && (
                  <path
                    d={`M34 ${y + 8} L104 ${y - 13} L179 ${y + 9} L105 ${y + 32}Z`}
                    fill="url(#particles)"
                  />
                )}
                <path d={`M185 ${y + 10}H210`} stroke="#61706e" />
                <circle cx="185" cy={y + 10} r="2" fill="#b8c99d" />
                <text x="219" y={y + 14}>
                  {label}
                </text>
              </g>
            ))}
          </>
        ) : family === "motors" ? (
          <>
            <g {...button("structure")}>
              <circle
                cx="132"
                cy="106"
                r="82"
                fill="url(#metal)"
                stroke="#9cadaa"
              />
              <circle cx="132" cy="106" r="65" fill="#16252b" />
            </g>
            <g {...button("windings")}>
              {Array.from({ length: 12 }, (_, i) => (
                <rect
                  key={i}
                  x="123"
                  y="35"
                  width="18"
                  height="35"
                  rx="6"
                  fill="url(#copper)"
                  stroke="#efc8a0"
                  strokeWidth=".5"
                  transform={`rotate(${i * 30} 132 106)`}
                />
              ))}
            </g>
            <g {...button("rotor")}>
              <circle
                cx="132"
                cy="106"
                r="39"
                fill="url(#metal)"
                stroke="#bdcfa7"
              />
              {Array.from({ length: 6 }, (_, i) => (
                <rect
                  key={i}
                  x="125"
                  y="72"
                  width="14"
                  height="21"
                  rx="2"
                  fill={variant === "induction" ? "url(#copper)" : "url(#sage)"}
                  transform={`rotate(${i * 60} 132 106)`}
                />
              ))}
              <circle
                cx="132"
                cy="106"
                r="14"
                fill="#18272f"
                stroke="#859999"
              />
            </g>
            {[
              ["Rotor", 107],
              ["Windings", 55],
              ["Housing", 171],
            ].map(([s, y]) => (
              <g key={s}>
                <path d={`M198 ${y}H225`} stroke="#61706e" />
                <text x="232" y={Number(y) + 4}>
                  {s}
                </text>
              </g>
            ))}
          </>
        ) : family === "turbines" ? (
          <>
            <g {...button("airfoil")}>
              <path
                d="M120 20C167 22 176 43 161 81L145 147L93 160L101 101C107 60 77 28 120 20Z"
                fill="url(#metal)"
                stroke="#abb9af"
                strokeWidth="1.3"
              />
              <path
                d="M117 35C128 58 121 109 111 144M130 36C142 59 134 110 124 142M144 40C153 63 148 106 136 139"
                stroke="#293c43"
                fill="none"
                strokeWidth="2"
              />
              <path d="M165 75H211" stroke="#849894" />
              <text x="218" y="79">
                Airfoil alloy
              </text>
            </g>
            <g {...button(ids.includes("root") ? "root" : first)}>
              <path
                d="M90 153L150 142L162 156L105 173L86 166Z"
                fill="#8a9c9b"
                stroke="#b8c5b8"
              />
              <path
                d="M103 173L151 160L146 177L157 181L138 190L149 195L112 207L107 198L99 193L106 185Z"
                fill="url(#metal)"
                stroke="#69807f"
              />
              <path d="M160 180H211" stroke="#849894" />
              <text x="218" y="184">
                Blade root
              </text>
            </g>
            <text x="27" y="207" className="diagram-note">
              Illustrative airfoil
            </text>
          </>
        ) : family === "magnets" ? (
          <>
            <g {...button("cooling")}>
              <path
                d="M69 42C18 65 24 153 75 180L152 191C212 168 228 91 178 55Z"
                fill="url(#metal)"
                stroke="#8fa4a6"
              />
              <ellipse
                cx="150"
                cy="123"
                rx="65"
                ry="70"
                fill="#17282e"
                stroke="#aebcbc"
              />
            </g>
            <g {...button("coil")}>
              {Array.from({ length: 13 }, (_, i) => (
                <ellipse
                  key={i}
                  cx={102 + i * 4}
                  cy={106 + i * 1.2}
                  rx="39"
                  ry="56"
                  fill="none"
                  stroke={i % 3 === 0 ? "#bdcda1" : "#ba9578"}
                  strokeWidth="3"
                />
              ))}
              <ellipse cx="151" cy="121" rx="22" ry="35" fill="#0d181d" />
              <path d="M189 90H223" stroke="#829791" />
              <text x="229" y="94">
                Coil
              </text>
            </g>
            <path d="M208 159H226" stroke="#829791" />
            <text x="232" y="163">
              Cryostat
            </text>
          </>
        ) : family === "semiconductors" ? (
          <>
            {[
              {
                id: ids.includes("substrate") ? "substrate" : first,
                y: 160,
                fill: "#59697e",
                label: "Substrate",
              },
              {
                id: first,
                y: 127,
                fill: "url(#sage)",
                label:
                  variant === "gan-power"
                    ? "GaN layer"
                    : variant === "sic-power"
                      ? "SiC die"
                      : "Silicon",
              },
              {
                id: ids.includes("gate") ? "gate" : first,
                y: 94,
                fill: "#c2b194",
                label:
                  variant === "silicon-logic"
                    ? "Gate dielectric"
                    : "Active region",
              },
              {
                id: ids.includes("interconnect") ? "interconnect" : first,
                y: 61,
                fill: "url(#copper)",
                label:
                  variant === "silicon-logic" ? "Interconnects" : "Contacts",
              },
            ].map(({ id, y, fill, label }) => (
              <g key={y} {...button(id)}>
                <path
                  d={`M28 ${y}L100 ${y - 22}L187 ${y + 7}L113 ${y + 31}Z`}
                  fill={fill}
                  stroke="#98a9a7"
                />
                <path
                  d={`M28 ${y}V${y + 8}L113 ${y + 39}L187 ${y + 15}V${y + 7}L113 ${y + 31}Z`}
                  fill="#2e424c"
                />
                <path d={`M193 ${y + 7}H216`} stroke="#637976" />
                <text x="223" y={y + 11}>
                  {label}
                </text>
              </g>
            ))}
          </>
        ) : family === "aerospace" ? (
          <g {...button(first)}>
            <path
              d="M52 104L213 50L248 65L211 101L186 102L169 154L127 169L139 121L84 143Z"
              fill="url(#metal)"
              stroke="#becac1"
              strokeWidth="1.5"
            />
            {[90, 117, 170, 196].map((x, i) => (
              <ellipse
                key={x}
                cx={x}
                cy={118 - i * 12}
                rx="7"
                ry="4"
                fill="#13242b"
                stroke="#698587"
              />
            ))}
            <text x="44" y="195">
              Representative alloy bracket
            </text>
          </g>
        ) : family === "optics" ? (
          <g {...button(first)}>
            {variant === "fiber" ? (
              <>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <path
                    key={i}
                    d={`M30 ${58 + i * 13}C80 20 167 170 275 ${85 + i * 10}`}
                    fill="none"
                    stroke={i % 2 ? "#c1cda3" : "#73969c"}
                    strokeWidth="4"
                  />
                ))}
                <text x="45" y="193">
                  Germanium-containing glass
                </text>
              </>
            ) : (
              <>
                {[0, 1, 2].map((i) => (
                  <g key={i}>
                    <ellipse
                      cx={83 + i * 64}
                      cy="100"
                      rx="29"
                      ry="58"
                      fill={i === 1 ? "#9daac9" : "#678984"}
                      fillOpacity=".3"
                      stroke="#bacfc1"
                    />
                    <path
                      d={`M${83 + i * 64} 43C${107 + i * 64} 86 ${107 + i * 64} 123 ${83 + i * 64} 157`}
                      fill="none"
                      stroke="#769096"
                    />
                  </g>
                ))}
                <path
                  d="M20 100H291M20 77L291 119M20 123L291 81"
                  stroke="#d9b289"
                  strokeWidth="1"
                  opacity=".8"
                />
                <text x="92" y="191">
                  Infrared lens elements
                </text>
              </>
            )}
          </g>
        ) : family === "hydrogen" ? (
          <>
            {components.map((c, i) => (
              <g key={c.id} {...button(c.id)}>
                <path
                  d={`M${45 + i * 62} 62L${71 + i * 62} 49L${71 + i * 62} 153L${45 + i * 62} 169Z`}
                  fill={["url(#sage)", "url(#copper)", "url(#metal)"][i]}
                  stroke="#9daea1"
                />
                <text x={40 + i * 80} y="195">
                  {["Oxygen", "Hydrogen", "Hardware"][i]}
                </text>
              </g>
            ))}
            <path d="M30 108H270" stroke="#d5dec5" strokeDasharray="4 6" />
            <text x="105" y="32">
              Representative PEM cell
            </text>
          </>
        ) : (
          <g {...button(first)}>
            <rect
              x="64"
              y="68"
              width="190"
              height="76"
              rx="13"
              fill="#3b555b"
              fillOpacity=".6"
              stroke="#aabeb3"
            />
            <path d="M24 105H291" stroke="#dfbd91" strokeWidth="3" />
            {[
              [93, 89],
              [127, 123],
              [159, 84],
              [193, 130],
              [225, 100],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="7" fill="#b8c99d" />
                <circle
                  cx={x}
                  cy={y}
                  r="13"
                  fill="none"
                  stroke="#92a989"
                  strokeWidth=".7"
                />
              </g>
            ))}
            <text x="114" y="184">
              Rb-87 vapor cell
            </text>
            <text x="29" y="49" className="diagram-note">
              Probe light
            </text>
          </g>
        )}
      </svg>
      <figcaption>Representative design · Illustrative geometry</figcaption>
    </figure>
  );
}
