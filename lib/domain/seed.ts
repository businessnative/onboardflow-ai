import { addDays, auditEntry, generateOnboardingPlan, isoDate } from "./engine";
import { KNOWLEDGE_DOCUMENTS } from "./knowledge";
import { DEPARTMENTS, ROLE_TEMPLATES, ROLES, templateById } from "./role-templates";
import type {
  AccessRequest,
  Approval,
  AuditLog,
  DataSnapshot,
  Employee,
  Equipment,
  OffboardingRun,
  OnboardingRun,
  OnboardingTask,
  Reminder,
  TaskDependency,
} from "./types";

/**
 * A NovaWorks pillanatképe.
 *
 * KÉT DÖNTÉS, ami miatt így épül:
 *
 * 1. A folyamatok NEM kézzel írt feladatlisták, hanem ugyanazzal a
 *    `generateOnboardingPlan()`-nel készülnek, amit az élő űrlap is használ,
 *    majd egy szkriptelt lépéssorral „öregítjük” őket. Így a demó-adat nem
 *    tud elcsúszni a szabálymotortól: ha a sablon változik, a bemutatott
 *    cég is vele változik.
 *
 * 2. Minden dátum a MAI naphoz képest számolódik (`buildSeed(today)`), ezért a
 *    bemutató fél év múlva sem néz ki elavultnak. Determinisztikus: ugyanarra a
 *    napra mindig ugyanazt adja.
 */

/* ── Meglévő csapat ──────────────────────────────────────────────────────── */

const STAFF: Omit<Employee, "startDate">[] = [
  {
    id: "emp-toth-eszter",
    name: "Tóth Eszter",
    personalEmail: "",
    companyEmail: "eszter.toth@novaworks.example",
    roleTitle: "Marketing vezető",
    departmentId: "dept-marketing",
    managerId: null,
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-varga-zoltan",
    name: "Varga Zoltán",
    personalEmail: "",
    companyEmail: "zoltan.varga@novaworks.example",
    roleTitle: "Értékesítési vezető",
    departmentId: "dept-sales",
    managerId: null,
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-balogh-marta",
    name: "Balogh Márta",
    personalEmail: "",
    companyEmail: "marta.balogh@novaworks.example",
    roleTitle: "Működési vezető",
    departmentId: "dept-ops",
    managerId: null,
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-kiss-peter",
    name: "Kiss Péter",
    personalEmail: "",
    companyEmail: "peter.kiss@novaworks.example",
    roleTitle: "Pénzügyi vezető",
    departmentId: "dept-finance",
    managerId: null,
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-szabo-gergo",
    name: "Szabó Gergő",
    personalEmail: "",
    companyEmail: "gergo.szabo@novaworks.example",
    roleTitle: "Fejlesztési vezető",
    departmentId: "dept-dev",
    managerId: null,
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-nemeth-krisztina",
    name: "Németh Krisztina",
    personalEmail: "",
    companyEmail: "krisztina.nemeth@novaworks.example",
    roleTitle: "HR-partner",
    departmentId: "dept-ops",
    managerId: "emp-balogh-marta",
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-fekete-andras",
    name: "Fekete András",
    personalEmail: "",
    companyEmail: "andras.fekete@novaworks.example",
    roleTitle: "IT-rendszergazda",
    departmentId: "dept-ops",
    managerId: "emp-balogh-marta",
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-simon-nora",
    name: "Simon Nóra",
    personalEmail: "",
    companyEmail: "nora.simon@novaworks.example",
    roleTitle: "Kampánymenedzser",
    departmentId: "dept-marketing",
    managerId: "emp-toth-eszter",
    location: "Debrecen",
    employmentType: "full-time",
  },
  {
    id: "emp-orosz-daniel",
    name: "Orosz Dániel",
    personalEmail: "",
    companyEmail: "daniel.orosz@novaworks.example",
    roleTitle: "Senior fejlesztő",
    departmentId: "dept-dev",
    managerId: "emp-szabo-gergo",
    location: "Budapest",
    employmentType: "full-time",
  },
  {
    id: "emp-racz-gabor",
    name: "Rácz Gábor",
    personalEmail: "",
    companyEmail: "gabor.racz@novaworks.example",
    roleTitle: "Értékesítési manager",
    departmentId: "dept-sales",
    managerId: "emp-varga-zoltan",
    location: "Budapest",
    employmentType: "full-time",
  },
];

/* ── Belépők ─────────────────────────────────────────────────────────────── */

/**
 * Egy belépő forgatókönyve. A `completed` a sablonbeli `key` értékeket sorolja
 * fel, amik már elkészültek — a többi nyitva marad, és a haladás ebből SZÁMOLÓDIK.
 * Sehol nem írunk kézzel százalékot.
 */
type HireScript = {
  employee: Omit<Employee, "startDate"> & { startOffsetDays: number };
  templateId: string;
  /** Elkészült feladatok kulcsai. */
  completed: string[];
  /** Jóváhagyott, de még ki nem adott hozzáférések (jóváhagyás megvan, IT dolgozik rajta). */
  approvedPending?: string[];
  /** Elutasított igénylések, indoklással. */
  rejected?: { key: string; note: string }[];
};

const HIRES: HireScript[] = [
  {
    // A bemutató fő szereplője: minden készen van, kivéve a CRM-hozzáférést —
    // pontosan az az egy dolog, ami nélkül nem tud dolgozni.
    employee: {
      id: "emp-kovacs-anna",
      name: "Kovács Anna",
      personalEmail: "anna.kovacs.demo@example.com",
      companyEmail: "anna.kovacs@novaworks.example",
      roleTitle: "Marketing manager",
      departmentId: "dept-marketing",
      managerId: "emp-toth-eszter",
      location: "Budapest",
      employmentType: "full-time",
      startOffsetDays: 7,
    },
    templateId: "tpl-marketing-manager",
    completed: [
      "hrProfile",
      "contract",
      "workspace",
      "slack",
      "laptop",
      "notion",
      "analytics",
      "googleAds",
      "figma",
      "brandFolder",
      "managerWelcome",
      "securityTraining",
    ],
    approvedPending: ["metaBusiness"],
  },
  {
    // Frissen indult folyamat: a HR profil megvan, minden más előtte van.
    employee: {
      id: "emp-nagy-tamas",
      name: "Nagy Tamás",
      personalEmail: "tamas.nagy.demo@example.com",
      companyEmail: "tamas.nagy@novaworks.example",
      roleTitle: "Értékesítési manager",
      departmentId: "dept-sales",
      managerId: "emp-varga-zoltan",
      location: "Szeged",
      employmentType: "full-time",
      startOffsetDays: 14,
    },
    templateId: "tpl-sales-manager",
    completed: ["hrProfile", "contract"],
  },
  {
    // Három nap a kezdésig, és a felhőkörnyezet biztonsági jóváhagyása áll.
    // Ez a függőség-lánc iskolapéldája: a `cloudEnv` a GitHubra ÉS a
    // biztonsági képzésre is vár.
    employee: {
      id: "emp-feher-daniel",
      name: "Fehér Dániel",
      personalEmail: "daniel.feher.demo@example.com",
      companyEmail: "daniel.feher@novaworks.example",
      roleTitle: "Fejlesztő",
      departmentId: "dept-dev",
      managerId: "emp-szabo-gergo",
      location: "Budapest",
      employmentType: "full-time",
      startOffsetDays: 3,
    },
    templateId: "tpl-developer",
    completed: ["hrProfile", "contract", "workspace", "slack", "laptop", "github", "issueTracker"],
  },
  {
    // Már belépett, minden lezárva — ő adja a „time to ready” mintát.
    employee: {
      id: "emp-horvath-julia",
      name: "Horváth Júlia",
      personalEmail: "julia.horvath.demo@example.com",
      companyEmail: "julia.horvath@novaworks.example",
      roleTitle: "Működési szakértő",
      departmentId: "dept-ops",
      managerId: "emp-balogh-marta",
      location: "Budapest",
      employmentType: "full-time",
      startOffsetDays: -12,
    },
    templateId: "tpl-ops-specialist",
    completed: [
      "hrProfile",
      "contract",
      "workspace",
      "slack",
      "laptop",
      "securityTraining",
      "managerWelcome",
      "notion",
      "crm",
      "processTraining",
      "review30",
    ],
  },
  {
    // Távoli kezdés, elutasított banki nézettel — a rendszer az elutasítást is
    // ugyanúgy naplózza, mint a jóváhagyást.
    employee: {
      id: "emp-lakatos-bence",
      name: "Lakatos Bence",
      personalEmail: "bence.lakatos.demo@example.com",
      companyEmail: "bence.lakatos@novaworks.example",
      roleTitle: "Pénzügyi elemző",
      departmentId: "dept-finance",
      managerId: "emp-kiss-peter",
      location: "Győr",
      employmentType: "part-time",
      startOffsetDays: 21,
    },
    templateId: "tpl-finance-analyst",
    completed: ["hrProfile"],
    rejected: [
      {
        key: "bankView",
        note: "Részmunkaidős szerepkörhöz banki nézet nem indokolt. Újratárgyalható a próbaidő után.",
      },
    ],
  },
];

/* ── Kilépés ─────────────────────────────────────────────────────────────── */

const OFFBOARDING_STEPS: Omit<OffboardingRun["steps"][number], "status">[] = [
  {
    key: "disableAccess",
    title: "Hozzáférések visszavonása",
    description: "Minden rendszerfiók letiltása, a Google Workspace-fiók felfüggesztése.",
    owner: "IT",
    criticality: "high",
  },
  {
    key: "transferOwnership",
    title: "Tulajdonjogok átadása",
    description: "Dokumentumok, naptárak és CRM-rekordok átírása az átvevő kollégára.",
    owner: "Manager",
    criticality: "high",
  },
  {
    key: "equipmentReturn",
    title: "Eszközök visszavétele",
    description: "Laptop, telefon, monitor és belépőkártya visszavétele, állapotfelmérés.",
    owner: "Facilities",
    criticality: "high",
  },
  {
    key: "handover",
    title: "Feladatátadás",
    description: "Folyamatban lévő ügyek írásos átadása, ügyfélbemutatás az átvevőnek.",
    owner: "Manager",
    criticality: "medium",
  },
  {
    key: "credentialRemoval",
    title: "Kulcsok és jelszavak visszavonása",
    description:
      "Megosztott hozzáférések cseréje, a kétlépcsős azonosításhoz használt eszköz eltávolítása.",
    owner: "Security",
    criticality: "high",
  },
  {
    key: "exitChecklist",
    title: "Kilépési adminisztráció",
    description: "Elszámolás, kilépési beszélgetés, munkaügyi dokumentumok lezárása.",
    owner: "HR",
    criticality: "medium",
  },
];

/* ── Építés ──────────────────────────────────────────────────────────────── */

export function todayIso(): string {
  return isoDate(new Date());
}

export function buildSeed(today: string = todayIso()): DataSnapshot {
  const employees: Employee[] = STAFF.map((s, i) => ({
    ...s,
    // A meglévő csapat régen kezdett — a pontos nap itt nem információ.
    startDate: addDays(today, -(400 + i * 120)),
  }));

  const onboardingRuns: OnboardingRun[] = [];
  const onboardingTasks: OnboardingTask[] = [];
  const taskDependencies: TaskDependency[] = [];
  const accessRequests: AccessRequest[] = [];
  const approvals: Approval[] = [];
  const equipment: Equipment[] = [];
  const reminders: Reminder[] = [];
  const auditLogs: AuditLog[] = [];

  for (const hire of HIRES) {
    const { startOffsetDays, ...rest } = hire.employee;
    const employee: Employee = { ...rest, startDate: addDays(today, startOffsetDays) };
    employees.push(employee);

    const template = templateById(hire.templateId);
    if (!template) throw new Error(`Ismeretlen sablon a seedben: ${hire.templateId}`);

    const prefix = employee.id;
    const createdAt = addDays(employee.startDate, -21);
    const plan = generateOnboardingPlan(employee, template, prefix, createdAt);

    const done = new Set(hire.completed);
    const approvedPending = new Set(hire.approvedPending ?? []);
    const rejectedMap = new Map((hire.rejected ?? []).map((r) => [r.key, r.note]));

    // Feladatok „öregítése”: a kész feladatok lezárva, a többi nyitva.
    for (const task of plan.tasks) {
      if (done.has(task.blueprintKey)) {
        task.status = "COMPLETED";
        task.completedAt = addDays(task.dueDate, -1);
      }
    }

    // Hozzáférés-igénylések állapota. A szabály itt is él: COMPLETED csak ott,
    // ahol jóváhagyás is készül hozzá.
    for (const req of plan.accessRequests) {
      const task = plan.tasks.find((t) => t.id === req.taskId);
      const key = task?.blueprintKey ?? "";
      const approverTeam = task?.approver ?? "IT";

      if (rejectedMap.has(key)) {
        req.status = "REJECTED";
        approvals.push({
          id: `${prefix}-appr-${key}`,
          accessRequestId: req.id,
          approverTeam,
          decision: "REJECTED",
          decidedBy: approverName(approverTeam, employee.managerId, employees),
          decidedAt: addDays(req.requestedAt, 2),
          note: rejectedMap.get(key),
        });
        auditLogs.push(
          auditEntry({
            id: `${prefix}-audit-rej-${key}`,
            who: approverName(approverTeam, employee.managerId, employees),
            what: `${req.system}-hozzáférés elutasítva`,
            when: addDays(req.requestedAt, 2),
            entity: "approvals",
            entityId: req.id,
            oldValue: { status: "REQUESTED" },
            newValue: { status: "REJECTED", note: rejectedMap.get(key) },
            privileged: true,
          }),
        );
        continue;
      }

      if (done.has(key)) {
        approvals.push({
          id: `${prefix}-appr-${key}`,
          accessRequestId: req.id,
          approverTeam,
          decision: "APPROVED",
          decidedBy: approverName(approverTeam, employee.managerId, employees),
          decidedAt: addDays(req.requestedAt, 1),
        });
        req.status = "COMPLETED";
        auditLogs.push(
          auditEntry({
            id: `${prefix}-audit-ok-${key}`,
            who: approverName(approverTeam, employee.managerId, employees),
            what: `${req.system}-hozzáférés jóváhagyva`,
            when: addDays(req.requestedAt, 1),
            entity: "approvals",
            entityId: req.id,
            oldValue: { status: "REQUESTED" },
            newValue: { status: "APPROVED" },
            privileged: true,
          }),
        );
        auditLogs.push(
          auditEntry({
            id: `${prefix}-audit-prov-${key}`,
            who: "IT",
            what: `${req.system}-hozzáférés kiadva`,
            when: addDays(req.requestedAt, 2),
            entity: "access_requests",
            entityId: req.id,
            oldValue: { status: "APPROVED" },
            newValue: { status: "COMPLETED" },
            privileged: true,
          }),
        );
        continue;
      }

      if (approvedPending.has(key)) {
        approvals.push({
          id: `${prefix}-appr-${key}`,
          accessRequestId: req.id,
          approverTeam,
          decision: "APPROVED",
          decidedBy: approverName(approverTeam, employee.managerId, employees),
          decidedAt: addDays(req.requestedAt, 1),
        });
        req.status = "PROVISIONING";
        auditLogs.push(
          auditEntry({
            id: `${prefix}-audit-ok-${key}`,
            who: approverName(approverTeam, employee.managerId, employees),
            what: `${req.system}-hozzáférés jóváhagyva`,
            when: addDays(req.requestedAt, 1),
            entity: "approvals",
            entityId: req.id,
            newValue: { status: "APPROVED" },
            privileged: true,
          }),
        );
      }
      // Minden más marad REQUESTED — jóváhagyásra vár.
    }

    // Eszközök: ha a laptop-feladat kész, az eszközök kiadva.
    const laptopDone = done.has("laptop");
    for (const eq of plan.equipment) {
      eq.status = laptopDone ? "ASSIGNED" : "PENDING";
      if (laptopDone) eq.serial = `NW-${eq.id.slice(-4).toUpperCase()}`;
    }

    // Az emlékeztetők közül az fut le, aminek a napja már elmúlt.
    for (const rem of plan.reminders) {
      const dueOn = addDays(employee.startDate, -rem.triggerOffsetDays);
      if (dueOn <= today) rem.firedAt = dueOn;
    }

    onboardingRuns.push(plan.run);
    onboardingTasks.push(...plan.tasks);
    taskDependencies.push(...plan.dependencies);
    accessRequests.push(...plan.accessRequests);
    equipment.push(...plan.equipment);
    reminders.push(...plan.reminders);
    auditLogs.push(...plan.auditLogs);
  }

  // Kilépés: Rácz Gábor, két hét múlva.
  const leaver = employees.find((e) => e.id === "emp-racz-gabor");
  if (leaver) leaver.exitDate = addDays(today, 14);

  const offboardingRuns: OffboardingRun[] = leaver
    ? [
        {
          id: "off-racz-gabor",
          employeeId: leaver.id,
          startedAt: addDays(today, -3),
          steps: OFFBOARDING_STEPS.map((s, i) => ({
            ...s,
            // Az adminisztratív előkészítés fut, a visszavonás a kilépés napján.
            status: i >= 3 ? "PENDING" : i === 2 ? "IN_PROGRESS" : "COMPLETED",
          })),
        },
      ]
    : [];

  auditLogs.sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0));

  return {
    departments: DEPARTMENTS,
    roles: ROLES,
    roleTemplates: ROLE_TEMPLATES,
    employees,
    onboardingRuns,
    onboardingTasks,
    taskDependencies,
    accessRequests,
    approvals,
    equipment,
    knowledgeDocuments: KNOWLEDGE_DOCUMENTS,
    reminders,
    auditLogs,
    offboardingRuns,
  };
}

/** A jóváhagyó neve — vezetőnél a konkrét ember, csapatnál a csapat. */
function approverName(
  team: string,
  managerId: string | null,
  employees: Employee[],
): string {
  if (team === "Manager" && managerId) {
    return employees.find((e) => e.id === managerId)?.name ?? "Vezető";
  }
  const byTeam: Record<string, string> = {
    IT: "Fekete András (IT)",
    Security: "Fekete András (biztonság)",
    Finance: "Kiss Péter (pénzügy)",
    HR: "Németh Krisztina (HR)",
  };
  return byTeam[team] ?? team;
}
