"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";
import { Notice, ProgressBar } from "./Status";

/**
 * Az interaktív demó lépéssora.
 *
 * NEM ANIMÁCIÓ A LÁTVÁNY KEDVÉÉRT: a szerver egyetlen valódi hívásban legenerálja
 * a tervet, és a lépéseket abból adja vissza. A felület csak ütemezve fedi fel
 * őket, hogy követhető legyen, mi mit követ. Amit látsz, az tényleg megtörtént.
 *
 * A belépő mozgás rövid, mert itt sorok jelennek meg, nem egész szekció.
 */

export type Step = { key: string; title: string; detail: string };

export type GenerateResult = {
  runId: string;
  employeeName: string;
  steps: Step[];
  taskCount: number;
  accessRequestCount: number;
  projectedReadiness: number;
};

const STEP_DELAY_MS = 620;

export type Scenario = {
  id: string;
  label: string;
  icon: string;
  name: string;
  roleTitle: string;
  templateId: string;
  note: string;
};

export function OnboardingSequencer({ scenarios }: { scenarios: Scenario[] }) {
  const [selected, setSelected] = useState<Scenario>(scenarios[0]);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const reducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function generate() {
    clearTimers();
    setRunning(true);
    setError(null);
    setResult(null);
    setRevealed(0);

    // A kezdés két héttel későbbre esik — ennyi idő kell a lánc lefutásához.
    const start = new Date();
    start.setDate(start.getDate() + 14);
    const startDate = start.toISOString().slice(0, 10);

    try {
      const res = await fetch("/api/onboarding/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selected.name,
          roleTitle: selected.roleTitle,
          templateId: selected.templateId,
          startDate,
          location: "Budapest",
          employmentType: "full-time",
          personalEmail: "demo@example.com",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "A generálás nem sikerült.");
        setRunning(false);
        return;
      }

      setResult(data as GenerateResult);

      if (reducedMotion()) {
        setRevealed(data.steps.length);
        setRunning(false);
        return;
      }

      data.steps.forEach((_: Step, i: number) => {
        timers.current.push(
          setTimeout(() => {
            setRevealed(i + 1);
            if (i === data.steps.length - 1) setRunning(false);
          }, STEP_DELAY_MS * (i + 1)),
        );
      });
    } catch {
      setError("A kérés nem jutott el a szerverhez.");
      setRunning(false);
    }
  }

  const done = result !== null && revealed >= result.steps.length;

  return (
    <>
      <p className="kpi-label" style={{ marginBottom: 10 }}>
        Ki érkezik
      </p>
      <div className="card-grid" style={{ marginBottom: 20 }}>
        {scenarios.map((s) => (
          <button
            key={s.id}
            type="button"
            className={
              selected.id === s.id ? "card funnel-card active" : "card funnel-card"
            }
            aria-pressed={selected.id === s.id}
            onClick={() => {
              clearTimers();
              setSelected(s);
              setResult(null);
              setRevealed(0);
              setRunning(false);
              setError(null);
            }}
            style={{ textAlign: "left", font: "inherit", color: "inherit" }}
          >
            <div className="card-icon">
              <Icon name={s.icon} />
            </div>
            <h3>{s.label}</h3>
            <p>{s.note}</p>
          </button>
        ))}
      </div>

      <div className="form-actions" style={{ marginBottom: 24 }}>
        <OfButton
          dot
          label={running ? "Generálás fut" : "Onboarding generálása"}
          disabled={running}
          onClick={generate}
        />
        {result ? (
          <Link href={`/manager/${result.runId}`} className="link-live">
            <Icon name="arrow-right" /> Teljes folyamat megnyitása
          </Link>
        ) : null}
      </div>

      {error ? (
        <Notice variant="danger" title="A generálás nem sikerült">
          {error}
        </Notice>
      ) : null}

      {result ? (
        <>
          <div className="step-seq">
            {result.steps.map((step, i) => {
              const isDone = i < revealed - 1 || done;
              const isActive = i === revealed - 1 && !done;
              const isVisible = i < revealed;
              const cls = [
                "step-seq-item",
                isVisible ? "is-revealed" : "",
                isDone ? "is-done" : "",
                isActive ? "is-active" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div
                  key={step.key}
                  className={cls}
                  style={{ visibility: isVisible ? "visible" : "hidden" }}
                  aria-hidden={!isVisible}
                >
                  <span className="step-seq-mark">
                    {isDone ? <Icon name="check" /> : i + 1}
                  </span>
                  <span className="step-seq-body">
                    <span className="step-seq-title">{step.title}</span>
                    <span className="step-seq-detail" style={{ display: "block" }}>
                      {step.detail}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          <div aria-live="polite">
            {done ? (
              <>
                <div style={{ marginBottom: 18 }}>
                  <ProgressBar
                    percent={result.projectedReadiness}
                    label={`${result.employeeName} tervezett készültsége a kezdés napjára`}
                  />
                </div>

                <Notice variant="accent" icon="info" title="Mit jelent ez a szám">
                  A {result.projectedReadiness}% azt mutatja, mennyi lesz készen az első
                  munkanapon, ha a terv szerint halad minden. Ami később esedékes — például a
                  harmincnapos visszajelzés —, az nem hiányzik a kezdés napján, ezért nem is
                  számít bele.
                </Notice>

                <Notice variant="warn" icon="shield" title="Egyetlen hozzáférés sincs kiadva">
                  A {result.accessRequestCount} igénylés mind jóváhagyásra vár. A rendszer
                  előkészítette őket, de kiadni csak ember tud — nyisd meg a folyamatot, és
                  próbáld ki, mi történik, ha jóváhagyás nélkül akarsz lezárni egy feladatot.
                </Notice>
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </>
  );
}
