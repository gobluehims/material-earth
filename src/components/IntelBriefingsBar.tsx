import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  GraduationCap,
  X,
} from "lucide-react";
import { STATUS_LABELS } from "../data/supply-chains";
import {
  guidedIntelBriefings,
  type IntelBriefing,
  type IntelBriefingStep,
} from "../data/supply-chains/briefings";

export function IntelBriefingsBar({
  briefingId,
  stepIndex,
  onSelectStep,
  onClose,
}: {
  briefingId: string | null;
  stepIndex: number;
  onSelectStep: (
    briefing: IntelBriefing,
    step: IntelBriefingStep,
    index: number,
  ) => void;
  onClose: () => void;
}) {
  const briefings = guidedIntelBriefings();
  const activeBriefing =
    briefings.find((b) => b.id === briefingId) ?? briefings[0];
  const clampedIndex = Math.max(
    0,
    Math.min(activeBriefing.steps.length - 1, stepIndex),
  );
  const step = activeBriefing.steps[clampedIndex];
  const hasPrev = clampedIndex > 0;
  const hasNext = clampedIndex < activeBriefing.steps.length - 1;

  const activeChapterIdx = briefings.findIndex((b) => b.id === activeBriefing.id);
  const chaptersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const activeBtn = chaptersRef.current?.querySelector<HTMLButtonElement>(
      ".ibb-chapter-btn.active",
    );
    activeBtn?.scrollIntoView({
      behavior: "instant",
      inline: "nearest",
      block: "nearest",
    });
  }, [activeBriefing.id]);

  return (
    <section
      className="intel-briefings-bar"
      aria-label="Guided intelligence briefings"
    >
      <div className="ibb-top">
        <div className="ibb-title-row">
          <span className="sc-kicker">
            <GraduationCap size={13} aria-hidden="true" /> Guided Intel
            Briefings · Chapter {activeChapterIdx + 1} of {briefings.length} ·
            Learn on the Live 3D Earth
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label="Close guided briefings"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div
          ref={chaptersRef}
          className="ibb-chapters"
          role="tablist"
          aria-label="Choose a briefing chapter"
        >
          {briefings.map((item) => {
            const active = item.id === activeBriefing.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`ibb-chapter-btn${active ? " active" : ""}`}
                onClick={() => onSelectStep(item, item.steps[0], 0)}
              >
                <strong>{item.shortTitle}</strong>
                <small>{item.tag}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="ibb-body">
        <div className="ibb-step-copy">
          <div className="ibb-step-meta">
            <span className="ibb-step-pill">
              Step {clampedIndex + 1} of {activeBriefing.steps.length}
            </span>
            <span className="ibb-chapter-name">{activeBriefing.title}</span>
          </div>
          <h3>{step.title}</h3>
          <p>{step.takeaway}</p>
        </div>

        <aside className="ibb-evidence-box">
          <span className="sc-kicker">Verified Primary Figure</span>
          <strong>{step.metricDisplay}</strong>
          <span className="sc-provenance compact">
            <span className={`sc-status sc-status-${step.provenance.status}`}>
              {STATUS_LABELS[step.provenance.status]}
            </span>
            <span className="sc-date">{step.provenance.date}</span>
            <a
              href={step.provenance.url}
              target="_blank"
              rel="noreferrer"
              title={step.provenance.scope}
            >
              {step.provenance.locator}
              <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          </span>
        </aside>
      </div>

      <div className="ibb-footer">
        <div className="ibb-dots" aria-hidden="true">
          {activeBriefing.steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={idx === clampedIndex ? "active" : ""}
              aria-label={`Jump to step ${idx + 1}`}
              onClick={() => onSelectStep(activeBriefing, s, idx)}
            />
          ))}
        </div>

        <div className="ibb-nav-btns">
          <button
            type="button"
            className="sc-stage-nav-btn"
            disabled={!hasPrev}
            onClick={() =>
              hasPrev &&
              onSelectStep(
                activeBriefing,
                activeBriefing.steps[clampedIndex - 1],
                clampedIndex - 1,
              )
            }
          >
            <ArrowLeft size={13} /> Previous
          </button>
          {hasNext ? (
            <button
              type="button"
              className="sc-stage-nav-btn primary"
              onClick={() =>
                onSelectStep(
                  activeBriefing,
                  activeBriefing.steps[clampedIndex + 1],
                  clampedIndex + 1,
                )
              }
            >
              Next step <ArrowRight size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="sc-stage-nav-btn primary"
              onClick={() => {
                const nextIdx =
                  (briefings.findIndex((b) => b.id === activeBriefing.id) + 1) %
                  briefings.length;
                const nextChapter = briefings[nextIdx];
                onSelectStep(nextChapter, nextChapter.steps[0], 0);
              }}
            >
              Next briefing <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
