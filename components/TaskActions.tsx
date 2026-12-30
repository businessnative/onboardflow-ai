"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";

/**
 * Beavatkozó gombok egy feladathoz.
 *
 * A gomb tiltása NEM védelem, csak udvariasság: a szerver akkor is elutasítja a
 * szabálytalan kérést, ha valaki közvetlenül hívja az API-t. Ezért mutatjuk meg
 * a szerver hibaüzenetét is — az mondja meg, mi hiányzik.
 */
export function TaskActions({
  taskId,
  accessRequestId,
  canComplete,
  needsApproval,
  isDone,
}: {
  taskId: string;
  accessRequestId?: string;
  canComplete: boolean;
  needsApproval: boolean;
  isDone: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(url: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: url.includes("/decide") ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const blocked = Array.isArray(data.blockedBy) && data.blockedBy.length > 0
          ? ` (${data.blockedBy.join(", ")})`
          : "";
        setError(`${data.error ?? "A művelet nem hajtható végre."}${blocked}`);
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("A kérés nem jutott el a szerverhez.");
    } finally {
      setBusy(false);
    }
  }

  if (isDone) return null;
  const working = busy || pending;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
        {needsApproval && accessRequestId ? (
          <>
            <OfButton
              small
              dot
              label="Jóváhagyás"
              disabled={working}
              onClick={() => call(`/api/approvals/${accessRequestId}/decide`, { decision: "APPROVED" })}
            />
            <OfButton
              small
              variant="secondary"
              label="Elutasítás"
              disabled={working}
              onClick={() =>
                call(`/api/approvals/${accessRequestId}/decide`, {
                  decision: "REJECTED",
                  note: "A bemutatóban elutasítva.",
                })
              }
            />
          </>
        ) : (
          <OfButton
            small
            variant="secondary"
            label="Lezárás"
            disabled={working || !canComplete}
            onClick={() => call(`/api/onboarding/tasks/${taskId}`, { status: "COMPLETED" })}
          />
        )}
      </div>

      {error ? (
        <p
          className="field-error"
          role="alert"
          style={{ maxWidth: 260, textAlign: "right" }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
