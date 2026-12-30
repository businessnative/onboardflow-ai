import { NextResponse } from "next/server";
import { ACTING_USER, badRequest, engineErrorResponse, notFound, withOrigin } from "@/lib/api";
import { getAdapter } from "@/lib/data/adapter";
import { auditEntry, canTransitionOffboardingStep } from "@/lib/domain/engine";
import { todayIso } from "@/lib/domain/seed";
import { newId } from "@/lib/session";
import { TASK_STATUSES, type TaskStatus } from "@/lib/domain/types";

/**
 * Kilépési lépés állapotváltása.
 *
 * A belépéssel tükrözött szabály: a hozzáférés-visszavonás és a kulcscsere
 * jogosultságot érint, ezért kötelezően naplózódik. A sorrend is számít — a
 * tulajdonjogok átadását nem lehet a hozzáférés letiltása UTÁN elvégezni, mert
 * akkor már nincs miből átadni. A tényleges szabály a szabálymotorban él
 * (`canTransitionOffboardingStep`), nem itt — lásd az ottani megjegyzést.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ employeeId: string }> },
) {
  return withOrigin(req, async () => {
    const { employeeId } = await params;
    const body = (await req.json().catch(() => null)) as {
      stepKey?: string;
      status?: string;
    } | null;

    if (!body?.stepKey || !body.status || !TASK_STATUSES.includes(body.status as TaskStatus)) {
      return badRequest(`A stepKey kötelező, a status csak ez lehet: ${TASK_STATUSES.join(", ")}.`);
    }
    const next = body.status as TaskStatus;
    const stepKey = body.stepKey;

    const adapter = await getAdapter();

    return adapter.write((ops) => {
      const run = ops.snapshot.offboardingRuns.find((o) => o.employeeId === employeeId);
      if (!run) return notFound("Nincs kilépési folyamat ehhez a munkatárshoz.");

      const index = run.steps.findIndex((s) => s.key === stepKey);
      if (index === -1) return notFound("Nincs ilyen kilépési lépés.");
      const step = run.steps[index];

      const check = canTransitionOffboardingStep(step, next, run.steps);
      if (!check.ok) return engineErrorResponse(check.error);

      const steps = run.steps.map((s, i) => (i === index ? { ...s, status: next } : s));
      ops.patchOffboarding(run.id, { steps });

      const now = todayIso();
      const privileged = step.key === "disableAccess" || step.key === "credentialRemoval";
      ops.addAudit(
        auditEntry({
          id: newId("audit"),
          who: ACTING_USER,
          what: `Kilépési lépés: „${step.title}” → ${next}`,
          when: now,
          entity: "offboarding_runs",
          entityId: run.id,
          oldValue: { status: step.status },
          newValue: { status: next },
          privileged,
        }),
      );

      return NextResponse.json({ ok: true, status: next });
    });
  });
}
