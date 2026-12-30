import { NextResponse } from "next/server";
import { ACTING_USER, badRequest, engineErrorResponse, notFound, withOrigin } from "@/lib/api";
import { getAdapter } from "@/lib/data/adapter";
import {
  auditEntry,
  canTransitionAccess,
  canTransitionTask,
  checkPrivilegeEscalation,
} from "@/lib/domain/engine";
import { todayIso } from "@/lib/domain/seed";
import { newId } from "@/lib/session";
import { TASK_STATUSES, type TaskStatus } from "@/lib/domain/types";

/**
 * Feladat állapotváltása.
 *
 * A kliens ide bármit küldhet — a szabálymotor dönt. Aki közvetlenül próbálna
 * COMPLETED-et kérni jóváhagyás vagy előfeltétel nélkül, 409-et kap. Ezt
 * egységteszt is rögzíti (tests/engine.test.ts).
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ taskId: string }> }) {
  return withOrigin(req, async () => {
    const { taskId } = await params;
    const body = (await req.json().catch(() => null)) as { status?: string } | null;

    if (!body?.status || !TASK_STATUSES.includes(body.status as TaskStatus)) {
      return badRequest(`Az állapot csak ez lehet: ${TASK_STATUSES.join(", ")}.`);
    }
    const next = body.status as TaskStatus;

    const adapter = await getAdapter();

    return adapter.write((ops) => {
      const task = ops.snapshot.onboardingTasks.find((t) => t.id === taskId);
      if (!task) return notFound("Nincs ilyen feladat.");

      const check = canTransitionTask(task, next, {
        allTasks: ops.snapshot.onboardingTasks,
        dependencies: ops.snapshot.taskDependencies,
        accessRequests: ops.snapshot.accessRequests,
        approvals: ops.snapshot.approvals,
      });
      if (!check.ok) return engineErrorResponse(check.error);

      const now = todayIso();
      const request = ops.snapshot.accessRequests.find((r) => r.taskId === task.id);

      // Hozzáféréshez kötött feladat lezárása egyben a kiadást is jelenti.
      // Itt kell másodszor is ellenőrizni a jogosultsági szintet: a feladat
      // jóváhagyása és a KIADÁS két külön lépés, és az emelt szintűnél nem
      // elég bármilyen jóváhagyás.
      if (next === "COMPLETED" && request) {
        const escalation = checkPrivilegeEscalation(
          request,
          ops.snapshot.approvals,
          task.approver,
        );
        if (!escalation.ok) return engineErrorResponse(escalation.error);

        // A kiadás két lépés: APPROVED → PROVISIONING → COMPLETED. Mindkettőt
        // a szabálymotorral ellenőriztetjük, hogy a végállapotot ne lehessen
        // átugrással elérni.
        const toProvisioning = canTransitionAccess(
          { ...request, status: "APPROVED" },
          "PROVISIONING",
          ops.snapshot.approvals,
        );
        if (!toProvisioning.ok) return engineErrorResponse(toProvisioning.error);

        const toCompleted = canTransitionAccess(
          { ...request, status: "PROVISIONING" },
          "COMPLETED",
          ops.snapshot.approvals,
        );
        if (!toCompleted.ok) return engineErrorResponse(toCompleted.error);

        ops.patchAccessRequest(request.id, { status: "COMPLETED" });
        ops.addAudit(
          auditEntry({
            id: newId("audit"),
            who: "IT",
            what: `${request.system} hozzáférés kiadva`,
            when: now,
            entity: "access_requests",
            entityId: request.id,
            oldValue: { status: request.status },
            newValue: { status: "COMPLETED" },
            privileged: true,
          }),
        );
      }

      ops.patchTask(task.id, {
        status: next,
        completedAt: next === "COMPLETED" ? now : undefined,
      });

      ops.addAudit(
        auditEntry({
          id: newId("audit"),
          who: ACTING_USER,
          what: `„${task.title}" feladat állapota: ${next}`,
          when: now,
          entity: "onboarding_tasks",
          entityId: task.id,
          oldValue: { status: task.status },
          newValue: { status: next },
          privileged: task.category === "ACCESS",
        }),
      );

      return NextResponse.json({ ok: true, status: next });
    });
  });
}
