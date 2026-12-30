"use client";

import Link from "next/link";
import { useState } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";
import type { Source } from "@/lib/ai/assistant";

/**
 * A belső asszisztens felülete.
 *
 * A FORRÁS NEM DÍSZ: minden válasz alatt ott van, melyik dokumentum melyik
 * szakasza alapján született, kattintható linkkel. Ha nincs forrás, akkor a
 * válasz az, hogy nem tudjuk — és ez így is jelenik meg, nem elmaszkolva.
 */

type Answer = {
  question: string;
  answer: string;
  sources: Source[];
  usedAi: boolean;
  unknown: boolean;
};

const EXAMPLES = [
  "Hogyan kérek szabadságot?",
  "Hol van a brand guideline?",
  "Ki hagyja jóvá a CRM-hozzáférést?",
  "Mikor van a heti marketing meeting?",
];

export function AssistantPanel() {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<Answer[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Az asszisztens most nem elérhető.");
        return;
      }

      setHistory((h) => [{ question: trimmed, ...data }, ...h].slice(0, 8));
      setQuestion("");
    } catch {
      setError("A kérés nem jutott el a szerverhez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(question);
        }}
      >
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="assistant-question">Kérdezd a céges asszisztenst</label>
          <input
            id="assistant-question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Például: hány nap távmunka jár hetente?"
            maxLength={500}
          />
        </div>
        <div className="form-actions" style={{ marginBottom: 14 }}>
          <OfButton
            dot
            type="submit"
            label={busy ? "Keresés fut" : "Kérdezem"}
            disabled={busy || question.trim().length === 0}
          />
        </div>
      </form>

      <div className="chip-row">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            className="chip"
            style={{ cursor: "pointer", font: "inherit", fontFamily: "var(--font-mono)" }}
            onClick={() => send(ex)}
            disabled={busy}
          >
            <Icon name="message-circle" /> {ex}
          </button>
        ))}
      </div>

      {error ? (
        <p className="field-error" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </p>
      ) : null}

      <div aria-live="polite">
        {history.length === 0 ? (
          <p className="empty">
            Az asszisztens csak a jóváhagyott belső anyagokból válaszol, és megmondja, honnan veszi.
          </p>
        ) : (
          <div className="stack">
            {history.map((item, i) => (
              <div key={`${item.question}-${i}`} className="stack-row">
                <div className="stack-row-head">
                  <span className="stack-row-title">{item.question}</span>
                  <span className="cell-mono">
                    {item.unknown ? "nincs fedezet" : item.usedAi ? "modell" : "forrás szerint"}
                  </span>
                </div>

                <p
                  className="stack-row-body"
                  style={{
                    fontSize: 15,
                    lineHeight: "23px",
                    color: item.unknown
                      ? "var(--color-warn)"
                      : "var(--color-foreground-soft)",
                    marginBottom: item.sources.length > 0 ? 12 : 0,
                  }}
                >
                  {item.answer}
                </p>

                {item.sources.length > 0 ? (
                  <>
                    <p className="kpi-label" style={{ marginBottom: 8 }}>
                      Forrás
                    </p>
                    <div className="chip-row" style={{ marginBottom: 0 }}>
                      {item.sources.map((s) => (
                        <Link
                          key={`${s.documentId}-${s.heading}`}
                          href={`/kb/${s.documentId}`}
                          className="chip"
                        >
                          <Icon name="file-text" /> {s.documentTitle} — {s.heading}
                        </Link>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
