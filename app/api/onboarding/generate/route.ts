import { NextResponse } from "next/server";
import { ACTING_USER, badRequest, withOrigin } from "@/lib/api";
import { getAdapter } from "@/lib/data/adapter";
import { auditEntry, generateOnboardingPlan, projectedReadinessAtStart } from "@/lib/domain/engine";
import { templateById } from "@/lib/domain/role-templates";
import { todayIso } from "@/lib/domain/seed";
import { newId } from "@/lib/session";
import { TEAM_LABEL } from "@/lib/view";
import type { Employee, EmploymentType } from "@/lib/domain/types";

/**
 * Onboarding terv generálása.
 *
 * A kimenet LÉPÉSEKRE bontva jön vissza, mert a felület ezt játssza le. A
 * lépések nem díszek: mindegyik a ténylegesen elkészült adatot írja le, tehát
 * amit az animáció mutat, az valóban megtörtént.
 *
 * A sablon kiválasztása NEM itt dől el: a hívó adja meg a `templateId`-t, amit
 * ember hagyott jóvá a szerep-elemzés után.
 */

type Body = {
  name?: string;
  personalEmail?: string;
  companyEmail?: string;
  roleTitle?: string;
  templateId?: string;
  departmentId?: string;
  managerId?: string;
  startDate?: string;
  location?: string;
  employmentType?: string;
};

const EMPLOYMENT: EmploymentType[] = ["full-time", "part-time", "contractor"];

export async function POST(req: Request) {
  return withOrigin(req, async () => {
    const body = (await req.json().catch(() => null)) as Body | null;
    if (!body) return badRequest("Hiányzó kérés-törzs.");

    const name = (body.name ?? "").trim();
    const templateId = (body.templateId ?? "").trim();
    const startDate = (body.startDate ?? "").trim();

    if (name.length < 3) return badRequest("A név legalább három karakter legyen.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      return badRequest("A kezdés dátuma éééé-hh-nn formátumú legyen.");
    }

    const template = templateById(templateId);
    if (!template) return badRequest("Ismeretlen szerep sablon.");

    const employmentType = EMPLOYMENT.includes(body.employmentType as EmploymentType)
      ? (body.employmentType as EmploymentType)
      : "full-time";

    const adapter = await getAdapter();

    return adapter.write((ops) => {
      const now = todayIso();
      const prefix = newId("demo");

      const department = ops.snapshot.departments.find((d) => d.id === template.departmentId);
      const manager =
        ops.snapshot.employees.find((e) => e.id === body.managerId) ??
        ops.snapshot.employees.find((e) => e.id === department?.headEmployeeId);

      const employee: Employee = {
        id: `${prefix}-emp`,
        name,
        personalEmail: (body.personalEmail ?? "").trim(),
        companyEmail: (body.companyEmail ?? "").trim(),
        roleTitle: (body.roleTitle ?? template.name).trim(),
        departmentId: template.departmentId,
        managerId: manager?.id ?? null,
        startDate,
        location: (body.location ?? "Budapest").trim(),
        employmentType,
      };

      const plan = generateOnboardingPlan(employee, template, prefix, now);

      ops.addEmployee(employee);
      ops.addRun(plan.run);
      // `addTasks`/`addDependencies`/`addAccessRequests`/`addEquipment`/
      // `addReminders` a demó-adapterben NO-OP: a `generateOnboardingPlan`
      // determinisztikus, ezért a süti csak a receptet (munkatárs + sablon +
      // időpont) tárolja, a tervet minden olvasásnál újraszámolja — lásd
      // `lib/data/demo-adapter.ts`. A hívásokat mégis megtartjuk, mert a
      // Supabase-adapter felé ez a valódi írási felület.
      ops.addTasks(plan.tasks);
      ops.addDependencies(plan.dependencies);
      ops.addAccessRequests(plan.accessRequests);
      ops.addEquipment(plan.equipment);
      ops.addReminders(plan.reminders);
      // A `plan.auditLogs`-t NEM írjuk itt: ugyanabból a determinisztikus
      // generálásból származik, amit a demó-adapter úgyis újraszámol —
      // duplán tárolni csak a sütit hízlalná feleslegesen.

      ops.addAudit(
        auditEntry({
          id: newId("audit"),
          who: ACTING_USER,
          what: `${employee.name} onboarding folyamata elindítva`,
          when: now,
          entity: "employees",
          entityId: employee.id,
          newValue: { roleTitle: employee.roleTitle, startDate, templateId: template.id },
          privileged: false,
        }),
      );

      // A lépéssor, amit a felület lejátszik. Minden sor tényleges adatra hivatkozik.
      const owners = [...new Set(plan.tasks.map((t) => TEAM_LABEL[t.owner]))];
      const firstDue = [...plan.tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

      const steps = [
        {
          key: "roleDetection",
          title: "Szerep felismerve",
          detail: `${employee.roleTitle} · ${department?.name ?? "ismeretlen osztály"}`,
        },
        {
          key: "templateSelected",
          title: "Sablon kiválasztva",
          detail: template.name,
        },
        {
          key: "tasksGenerated",
          title: "Feladatok generálva",
          detail: `${plan.tasks.length} feladat, ${plan.tasks.filter((t) => t.criticality === "high").length} kritikus`,
        },
        {
          key: "ownersAssigned",
          title: "Gazdák kiosztva",
          detail: owners.join(", "),
        },
        {
          key: "approvalsCreated",
          title: "Jóváhagyások előkészítve",
          detail: `${plan.accessRequests.length} hozzáférés-igénylés, mind jóváhagyásra vár`,
        },
        {
          key: "timelineBuilt",
          title: "Ütemterv felállítva",
          detail: `Az első határidő ${firstDue?.dueDate ?? startDate}, a kezdés ${startDate}`,
        },
      ];

      return NextResponse.json({
        ok: true,
        runId: plan.run.id,
        employeeName: employee.name,
        steps,
        taskCount: plan.tasks.length,
        accessRequestCount: plan.accessRequests.length,
        projectedReadiness: projectedReadinessAtStart(plan.tasks, startDate),
      });
    });
  });
}
