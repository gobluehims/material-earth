import { useCallback, useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { ArrowRight, ArrowUpRight, Pause, Play, RotateCcw } from "lucide-react";
import type { MotorPart, createTractionMotorScene } from "./tractionMotorScene";
import "./tractionMotor.css";

const motorParts = {
  rotor: {
    label: "Rotor magnets",
    title: "NdFeB rotor magnets",
    description:
      "The two poles on the rotor provide a permanent magnetic field. The rotor carries that field as it turns.",
    material: "neodymium",
  },
  windings: {
    label: "Windings",
    title: "Copper stator windings",
    description:
      "Current in the fixed copper coils creates the rotating stator field. The end turns connect conductors in the slots.",
    material: "copper",
  },
  structure: {
    label: "Stator core",
    title: "Electrical-steel stator core",
    description:
      "The laminated steel core guides magnetic flux. Its slots hold the windings and its thin sheets limit eddy currents.",
    material: "iron",
  },
} as const;
const partOrder = ["rotor", "windings", "structure"] as const;
const motorReference =
  "https://onlinedocs.microchip.com/oxy/GUID-69278EBA-9F00-4CEE-8103-2998236856BD-en-US-2/GUID-232FB98C-DB53-4E8B-9603-421460DED99D.html";

function MotorSection({
  hidden,
  rotor,
  field,
}: {
  hidden: boolean;
  rotor: Ref<SVGGElement>;
  field: Ref<SVGGElement>;
}) {
  return (
    <svg
      className={`motor-section${hidden ? " motor-section-hidden" : ""}`}
      viewBox="-130 -101 260 202"
      role="img"
      aria-label="Motor end view showing two rotor poles and a field arrow inside a ring of stationary copper coils and steel teeth"
    >
      <circle r="80" fill="#c3ccd8" stroke="#161b26" strokeWidth="1.4" />
      <circle r="73" fill="none" stroke="#798694" strokeWidth="0.8" />
      <circle r="68" fill="#f8f9fb" stroke="#161b26" strokeWidth="1.4" />
      {Array.from({ length: 12 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 30})`}>
          <path d="M-11 -70 H11 V-52 H-11 Z" fill="#acbabf" stroke="#161b26" />
          <path
            d="M-17 -66 Q-20 -62 -16 -55 M17 -66 Q20 -62 16 -55"
            fill="none"
            stroke="#a34f22"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      ))}
      <g ref={rotor}>
        <circle r="40" fill="#c0cad3" stroke="#161b26" strokeWidth="1.4" />
        <path
          d="M17.2 -39 A42.6 42.6 0 0 1 17.2 39 L13 30 A32.6 32.6 0 0 0 13 -30 Z"
          fill="#bb483d"
          stroke="#161b26"
        />
        <path
          d="M17.2 -39 A42.6 42.6 0 0 1 17.2 39 L13 30 A32.6 32.6 0 0 0 13 -30 Z"
          fill="#32679c"
          stroke="#161b26"
          transform="rotate(180)"
        />
        <circle r="10" fill="#8796a7" stroke="#161b26" strokeWidth="1.4" />
        <path d="M-5 -5 H5 V5 H-5 Z" fill="none" stroke="#f8f9fb" />
      </g>
      <g ref={field} transform="rotate(-28)">
        <path
          d="M13 0 H46 M39 -5 L46 0 39 5"
          fill="none"
          stroke="#176448"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function TractionMotorExplainer({
  reducedMotion,
  onEvidence,
}: {
  reducedMotion: boolean;
  onEvidence: (part: MotorPart, material: string) => void;
}) {
  const [display, setDisplay] = useState<"3d" | "2d" | "fallback">("3d");
  const [rendered, setRendered] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [part, setPart] = useState<MotorPart>("rotor");
  const selectedPart = motorParts[part];
  const activePart = useRef<MotorPart>("rotor");
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createTractionMotorScene> | null>(
    null,
  );
  const slider = useRef<HTMLInputElement>(null);
  const readout = useRef<HTMLOutputElement>(null);
  const sectionRotor = useRef<SVGGElement>(null);
  const sectionField = useRef<SVGGElement>(null);
  const angle = useRef(0);
  const shownAngle = useRef(0);
  const visible3d = display === "3d" && rendered;

  const writeAngle = useCallback((value: number) => {
    angle.current = value;
    const rounded = Math.round(value);
    if (shownAngle.current === rounded) return;
    shownAngle.current = rounded;
    if (slider.current) slider.current.value = String(rounded);
    if (readout.current) readout.current.value = `${rounded}°`;
    sectionRotor.current?.setAttribute("transform", `rotate(${-rounded})`);
    sectionField.current?.setAttribute("transform", `rotate(${-rounded - 28})`);
  }, []);

  const selectPart = useCallback((next: MotorPart) => {
    activePart.current = next;
    setPart(next);
    scene.current?.select(next);
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (display !== "3d" || !target) return;
    let cancelled = false;
    const unavailable = () => {
      if (cancelled) return;
      setPlaying(false);
      setDisplay("fallback");
    };
    import("./tractionMotorScene")
      .then(({ createTractionMotorScene }) => {
        if (cancelled) return;
        scene.current = createTractionMotorScene(target, {
          onAngle: writeAngle,
          onPart: selectPart,
          onUnavailable: unavailable,
        });
        scene.current.setAngle(angle.current);
        scene.current.select(activePart.current);
        setRendered(true);
      })
      .catch(unavailable);
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [display, selectPart, writeAngle]);

  useEffect(() => {
    if (reducedMotion) {
      scene.current?.setPlaying(false);
      setPlaying(false);
    }
  }, [reducedMotion]);

  function moveTo(value: number) {
    setPlaying(false);
    scene.current?.setPlaying(false);
    writeAngle(value);
    scene.current?.setAngle(value);
  }

  function step(by: number) {
    const value = Math.round(angle.current) + by;
    moveTo(value < 0 ? value + 360 : value > 360 ? value - 360 : value);
  }

  function toggleDisplay() {
    setPlaying(false);
    scene.current?.setPlaying(false);
    setRendered(false);
    setDisplay(display === "3d" ? "2d" : "3d");
  }

  return (
    <>
      <p className="motor-scope">Representative cutaway with one pole pair.</p>
      <div className="motor-layout">
        <figure className="motor-figure">
          <div className="motor-drawing">
            <div className="motor-drawing-key" aria-hidden="true">
              <span>{visible3d ? "3D cutaway" : "End view"}</span>
              <span>
                <ArrowRight size={15} /> Stator field
              </span>
            </div>
            {display === "3d" && (
              <canvas
                ref={canvas}
                className={
                  visible3d ? "motor-canvas motor-canvas-ready" : "motor-canvas"
                }
                aria-hidden={!visible3d}
                aria-label="Three-dimensional motor cutaway. Drag to orbit or use the part buttons for descriptions."
                role="img"
              />
            )}
            <MotorSection
              hidden={visible3d}
              rotor={sectionRotor}
              field={sectionField}
            />
            <div className="motor-pole-key">
              <span>
                <i className="motor-north" aria-hidden="true" /> North pole
              </span>
              <span>
                <i className="motor-south" aria-hidden="true" /> South pole
              </span>
            </div>
          </div>
          <figcaption className="motor-caption" role="status">
            {visible3d
              ? "Drag to orbit · Tap a part"
              : display === "fallback"
                ? "3D unavailable · Use the end view"
                : display === "2d"
                  ? "Motor cross-section"
                  : "Preparing 3D cutaway…"}
          </figcaption>
          <div className="motor-controls">
            <div className="motor-transport">
              <button
                type="button"
                className="motor-play"
                disabled={!visible3d || reducedMotion}
                onClick={() => {
                  setPlaying(!playing);
                  scene.current?.setPlaying(!playing);
                }}
              >
                {playing ? (
                  <Pause size={15} aria-hidden="true" />
                ) : (
                  <Play size={15} aria-hidden="true" />
                )}
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                aria-label="Step back 30 degrees"
                onClick={() => step(-30)}
              >
                −30°
              </button>
              <button
                type="button"
                aria-label="Step forward 30 degrees"
                onClick={() => step(30)}
              >
                +30°
              </button>
            </div>
            <div className="motor-angle">
              <label htmlFor="motor-angle">Rotor angle</label>
              <output ref={readout} htmlFor="motor-angle" aria-live="off">
                0°
              </output>
              <input
                ref={slider}
                id="motor-angle"
                type="range"
                min="0"
                max="360"
                step="1"
                defaultValue="0"
                onChange={(event) => moveTo(event.currentTarget.valueAsNumber)}
              />
            </div>
            <div className="motor-view-controls">
              {display !== "fallback" && (
                <button type="button" onClick={toggleDisplay}>
                  {display === "3d" ? "Use 2D view" : "Use 3D view"}
                </button>
              )}
              {visible3d && (
                <button
                  type="button"
                  onClick={() => scene.current?.resetView()}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Reset view
                </button>
              )}
              {reducedMotion && <span>Reduced motion</span>}
            </div>
          </div>
        </figure>
        <section className="motor-reading" aria-label="How the motor works">
          <p>
            Three-phase current in the fixed windings creates a rotating
            magnetic field. It pulls the rotor’s permanent magnets around,
            turning the shaft.
          </p>
          <p>
            The arrow shows a field that leads the rotor by an illustrative
            angle. In steady synchronous operation, both turn at the same speed.
          </p>
          <div
            className="motor-part-controls"
            role="group"
            aria-label="Motor parts"
          >
            {partOrder.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={part === id}
                className={`motor-part motor-part-${id}`}
                onClick={() => selectPart(id)}
              >
                <i aria-hidden="true" />
                {motorParts[id].label}
              </button>
            ))}
          </div>
          <div className="motor-part-note">
            <div aria-live="polite">
              <h3>{selectedPart.title}</h3>
              <p>{selectedPart.description}</p>
            </div>
            <button
              type="button"
              onClick={() => onEvidence(part, selectedPart.material)}
            >
              Explore {selectedPart.material} evidence{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
      <div className="motor-references">
        <a href={motorReference} target="_blank" rel="noreferrer">
          Motor principle <ArrowUpRight size={13} aria-hidden="true" />
        </a>
        <a href="/licenses/inkworks.txt" target="_blank" rel="noreferrer">
          Inkworks renderer · MIT <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      </div>
    </>
  );
}
