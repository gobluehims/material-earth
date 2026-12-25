import { useEffect, useId, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  Sparkles,
} from "lucide-react";
import {
  askRagAnalyst,
  type RagAction,
  type RagExchange,
} from "../data/ragEngine";
import { Modal } from "./Dialogs";

const examples = [
  "I heard Russia and Ukraine are big nickel producers and grades differ — do we show that, and what about South America's golden triangle for lithium?",
  "Who really owns the DRC cobalt and Indonesian nickel mines versus their host-country flags?",
  "How much copper, silver, and lithium does a 5 GW AI data center buildout require?",
  "Why does Bolivia sit on 23 Mt of lithium at Salar de Uyuni yet produce near zero commercially?",
  "How does Russia's Rosatom control nuclear enrichment, and what did China restrict between 2023 and 2025?",
  "How do TOTO, Ajinomoto, and CoorsTek choke modern AI chips?",
];

export function AskDialog({
  history,
  setHistory,
  capacity,
  onRagAction,
  onClose,
}: {
  history: RagExchange[];
  setHistory: Dispatch<SetStateAction<RagExchange[]>>;
  capacity: number;
  onRagAction?: (action: RagAction) => void;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState("");
  const [openEvidence, setOpenEvidence] = useState<Record<number, boolean>>({});
  const inputId = useId();
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = transcript.current;
    if (!scroller) return;
    const latest = scroller.querySelector(".ask-exchange:last-child");
    if (latest) {
      latest.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [history]);

  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = transcript.current?.closest("dialog");
    if (!viewport || !dialog) return;
    const resize = () => {
      dialog.style.setProperty("--ask-viewport-height", `${viewport.height}px`);
      dialog.style.setProperty(
        "--ask-viewport-center",
        `${viewport.offsetTop + viewport.height / 2}px`,
      );
      dialog.style.setProperty(
        "--ask-viewport-middle",
        `${viewport.offsetLeft + viewport.width / 2}px`,
      );
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);

  const ask = (value: string) => {
    const text = value.trim();
    if (!text) return;
    setHistory((previous) => [
      ...previous.slice(-11),
      {
        id: (previous.at(-1)?.id ?? 0) + 1,
        question: text,
        answer: askRagAnalyst(text, capacity, previous.at(-1)?.answer.memory),
      },
    ]);
    setQuestion("");
  };

  return (
    <Modal
      title="Ask Material Earth · Zero-API RAG Analyst"
      onClose={onClose}
      className="ask-dialog rag-dialog"
    >
      <div className="ask-transcript" ref={transcript}>
        {!history.length && (
          <div className="ask-welcome">
            <div className="rag-badge-bar">
              <Sparkles size={13} aria-hidden="true" />
              <span>
                100% Local Zero-API Hybrid RAG · BM25 + Entity-Graph Synthesis ·
                15 Chains · 45 Materials · 208 Plants · 32 Hidden Champions
              </span>
            </div>
            <p>
              Ask multi-part, nuanced, or colloquial questions in plain English.
              The analyst digests each clause, clarifies misconceptions (like
              nickel Class 1 vs. Class 2, Russia vs. Ukraine, or Bolivia’s 23 Mt
              lithium paradox), retrieves grounded primary records locally in
              milliseconds, and links directly onto the 3D Earth.
            </p>
            <div className="ask-examples" aria-label="Example questions">
              {examples.map((example) => (
                <button key={example} onClick={() => ask(example)}>
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
        <div
          role="log"
          aria-label="Questions and answers"
          aria-relevant="additions"
        >
          {history.map((exchange) => {
            const ans = exchange.answer;
            const showEv = Boolean(openEvidence[exchange.id]);
            return (
              <article key={exchange.id} className="ask-exchange">
                <p className="ask-question">
                  <span className="sr-only">You. </span>
                  {exchange.question}
                </p>
                <div className="ask-answer rag-answer">
                  <div className="rag-digest-bar">
                    <span className="rag-mode-pill">{ans.digest.mode}</span>
                    <span className="rag-digest-text">{ans.digest.summary}</span>
                  </div>

                  <p className="rag-clarification">
                    <span className="sr-only">Material Earth. </span>
                    {ans.clarification}
                  </p>

                  {ans.sections.map((sec) => (
                    <div key={sec.heading} className="rag-section">
                      <h4>{sec.heading}</h4>
                      <ul>
                        {sec.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                      {sec.takeaway && (
                        <p className="rag-takeaway">{sec.takeaway}</p>
                      )}
                    </div>
                  ))}

                  {ans.actions.length > 0 && onRagAction && (
                    <div className="rag-actions" aria-label="Jump on 3D Earth">
                      {ans.actions.map((act) => (
                        <button
                          key={`${act.kind}:${act.target}`}
                          className="rag-action-chip"
                          onClick={() => {
                            onRagAction(act);
                            onClose();
                          }}
                        >
                          <Compass size={12} aria-hidden="true" />
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {ans.evidence.length > 0 && (
                    <div className="rag-evidence-wrap">
                      <button
                        type="button"
                        className="rag-evidence-toggle"
                        aria-expanded={showEv}
                        onClick={() =>
                          setOpenEvidence((prev) => ({
                            ...prev,
                            [exchange.id]: !prev[exchange.id],
                          }))
                        }
                      >
                        {showEv ? (
                          <ChevronDown size={13} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={13} aria-hidden="true" />
                        )}
                        <Database size={12} aria-hidden="true" />
                        Retrieved RAG Evidence ({ans.evidence.length} grounded chunks)
                      </button>
                      {showEv && (
                        <ul className="rag-evidence-list">
                          {ans.evidence.map((ev) => (
                            <li key={ev.id}>
                              <div className="rag-ev-head">
                                <span className="rag-ev-cat">{ev.category}</span>
                                <span className="rag-ev-score">
                                  match {ev.score}
                                </span>
                              </div>
                              <strong>{ev.title}</strong>
                              <p>{ev.snippet}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {ans.sources.length > 0 && (
                    <ul className="ask-citations" aria-label="Answer sources">
                      {ans.sources.map((source) => (
                        <li key={source.url}>
                          <a href={source.url} target="_blank" rel="noreferrer">
                            {source.title}{" "}
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
      <form
        className="ask-composer"
        onSubmit={(event) => {
          event.preventDefault();
          ask(question);
        }}
      >
        <label className="sr-only" htmlFor={inputId}>
          Ask a question
        </label>
        <input
          id={inputId}
          type="text"
          enterKeyHint="send"
          maxLength={320}
          placeholder="Ask anything — grades, ownership, export bans, BOM scale, countries…"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button
          className="primary-button"
          type="submit"
          disabled={!question.trim()}
        >
          Analyze
        </button>
      </form>
    </Modal>
  );
}
