"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";
import { CriticalityMark, TaskBadge } from "./Status";
import type { OffboardingStep } from "@/lib/domain/types";
import { TEAM_LABEL } from "@/lib/view";

/**
 * Kilépési lépéssor beavatkozással.
 *
 * A védett lépéseknél (hozzáférés-visszavonás, kulcscsere) a szerver akkor is
 * elutasít, ha a gomb elérhető — ugyanaz az elv, mint a belépésnél.
 */
export function OffboardingSteps({
  employeeId,
  steps,
}: {
  employeeId: string;
  steps: OffboardingStep[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);

  async function setStatus(stepKey: string, status: string) {
    setBusyKey(stepKey);
    setError(null);
    try {
      const res = await fetch(`/api/offboarding/${employeeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepKey, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const blocked =
          Array.isArray(data.blockedBy) && data.blockedBy.length > 0
            ? ` (${data.blockedBy.join(", ")})`
            : "";
        setError({ key: stepKey, message: `${data.error ?? "Nem hajtható végre."}${blocked}` });
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError({ key: stepKey, message: "A kérés nem jutott el a szerverhez." });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="task-list">
      {steps.map((step) => {
        const busy = busyKey === step.key || pending;
        const isDone = step.status === "COMPLETED";

        return (
          <div key={step.key} className={isDone ? "task-row is-done" : "task-row"}>
            <div className="task-main">
              <p className="task-title">{step.title}</p>
              <p className="task-desc">{step.description}</p>
              <div className="task-meta">
                <span>gazda: {TEAM_LABEL[step.owner]}</span>
                <CriticalityMark level={step.criticality} />
              </div>
              {error?.key === step.key ? (
                <p className="task-blocked-note" role="alert">
                  <Icon name="triangle-alert" />
                  {error.message}
                </p>
              ) : null}
            </div>

            <div className="task-side">
              <TaskBadge status={step.status} />
              {!isDone ? (
                <OfButton
                  small
                  variant="secondary"
                  label="Lezárás"
                  disabled={busy}
                  onClick={() => setStatus(step.key, "COMPLETED")}
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
