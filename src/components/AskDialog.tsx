import { useEffect, useId, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { ArrowUpRight } from "lucide-react";
import { answerQuestion } from "../data/ask";
import type { Exchange } from "../data/ask";
import { Modal } from "./Dialogs";

const examples = [
  "How do TOTO, Ajinomoto, and CoorsTek choke modern AI chips?",
  "What happens under a China + DRC Nov 2026 cobalt dual shock?",
  "Why does oil-waste sulfuric acid collide with EV batteries?",
  "Why do quantum computers depend on nuclear weapons decay?",
  "Why does every jetliner depend on natural rubber & 65k-ton presses?",
  "How much cobalt is in a 75 kWh EV battery?",
];

export function AskDialog({
  history,
  setHistory,
  capacity,
  onClose,
}: {
  history: Exchange[];
  setHistory: Dispatch<SetStateAction<Exchange[]>>;
  capacity: number;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState("");
  const inputId = useId();
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = transcript.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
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
        answer: answerQuestion(text, capacity, previous.at(-1)?.answer.context),
      },
    ]);
    setQuestion("");
  };

  return (
    <Modal title="Ask Material Earth" onClose={onClose} className="ask-dialog">
      <div className="ask-transcript" ref={transcript}>
        {!history.length && (
          <div className="ask-welcome">
            <p>
              Source-backed lookup over Material Earth’s verified USGS, MRDS,
              Argonne, IEA, US DOE, EU JRC, ECHA, ESA/CERN/ITER, OpenAlex
              peer-reviewed literature, and SEC 10-K/20-F records across all 12
              technologies, 188 named plants, and 32 Hidden Champions. Ask about
              any 6-stage supply chain, dual-shock cascades, byproduct ripples,
              invisible chokepoints, or battery capacity (1–200 kWh).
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
          {history.map((exchange) => (
            <article key={exchange.id} className="ask-exchange">
              <p className="ask-question">
                <span className="sr-only">You. </span>
                {exchange.question}
              </p>
              <div className="ask-answer">
                <p>
                  <span className="sr-only">Material Earth. </span>
                  {exchange.answer.text}
                </p>
                {exchange.answer.sources.length > 0 && (
                  <ul className="ask-citations" aria-label="Answer sources">
                    {exchange.answer.sources.map((source) => (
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
          ))}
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
          maxLength={240}
          placeholder="Ask a question…"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button
          className="primary-button"
          type="submit"
          disabled={!question.trim()}
        >
          Send
        </button>
      </form>
    </Modal>
  );
}
