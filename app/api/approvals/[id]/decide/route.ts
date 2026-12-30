import { NextResponse } from "next/server";
import { ACTING_USER, badRequest, engineErrorResponse, notFound, withOrigin } from "@/lib/api";
import { getAdapter } from "@/lib/data/adapter";
import { auditEntry, canTransitionAccess } from "@/lib/domain/engine";
import { todayIso } from "@/lib/domain/seed";
import { newId } from "@/lib/session";
import type { Approval } from "@/lib/domain/types";

/**
 * Jóváhagyási döntés egy hozzáférés-igénylésre.
 *
 * EZ AZ A PONT, ahol a rendszer ígérete teljesül vagy megbukik. A döntést ember
 * hozza, a rendszer csak rögzíti — és minden döntés naplóba kerül azzal együtt,
 * hogy ki hozta, mikor, és mi volt előtte.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withOrigin(req, async () => {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as {
      decision?: string;
      note?: string;
    } | null;

    if (!body || (body.decision !== "APPROVED" && body.decision !== "REJECTED")) {
      return badRequest("A döntés csak APPROVED vagy REJECTED lehet.");
    }
    const decision = body.decision;
    const note = typeof body.note === "string" ? body.note.slice(0, 400) : undefined;

    const adapter = await getAdapter();

    return adapter.write((ops) => {
      const request = ops.snapshot.accessRequests.find((r) => r.id === id);
      if (!request) return notFound("Nincs ilyen hozzáférés-igénylés.");

      const task = ops.snapshot.onboardingTasks.find((t) => t.id === request.taskId);
      const approverTeam = task?.approver ?? "IT";
      const now = todayIso();

      const nextStatus = decision === "APPROVED" ? "APPROVED" : "REJECTED";
      const check = canTransitionAccess(request, nextStatus, ops.snapshot.approvals);
      if (!check.ok) return engineErrorResponse(check.error);

      const approval: Approval = {
        id: newId("appr"),
        accessRequestId: request.id,
        approverTeam,
        decision,
        decidedBy: ACTING_USER,
        decidedAt: now,
        note,
      };

      ops.addApproval(approval);
      ops.patchAccessRequest(request.id, { status: nextStatus });

      ops.addAudit(
        auditEntry({
          id: newId("audit"),
          who: ACTING_USER,
          what: `${request.system} hozzáférés ${decision === "APPROVED" ? "jóváhagyva" : "elutasítva"}`,
          when: now,
          entity: "approvals",
          entityId: request.id,
          oldValue: { status: request.status },
          newValue: { status: nextStatus, note },
          privileged: true,
        }),
      );

      return NextResponse.json({ ok: true, status: nextStatus, approvalId: approval.id });
    });
  });
}
