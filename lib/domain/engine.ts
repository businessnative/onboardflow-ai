import type {
  AccessRequest,
  AccessStatus,
  Approval,
  AuditLog,
  Criticality,
  Employee,
  Equipment,
  OffboardingStep,
  OnboardingRun,
  OnboardingTask,
  Reminder,
  RoleTemplate,
  RunProgress,
  RunStage,
  TaskDependency,
  TaskStatus,
} from "./types";

/**
 * A rendszer szabálymotorja.
 *
 * MINDEN függvény tiszta: nincs I/O, nincs véletlen, nincs `Date.now()` a
 * paraméterlistán kívül. Ez két dolgot ad. Egy: egységteszttel bizonyítható,
 * hogy jóváhagyás nélkül nem lehet hozzáférést kiadni. Kettő: az API-rétegek
 * (demó és Supabase) ugyanazt a logikát futtatják, tehát nem csúszhatnak szét.
 *
 * A kliens SOSEM számol állapotot. Minden állapotváltás ezeken a függvényeken
 * megy át, szerver oldalon.
 */

/* ── Hibák ───────────────────────────────────────────────────────────────── */

export type EngineErrorCode =
  | "APPROVAL_REQUIRED"
  | "DEPENDENCY_UNMET"
  | "INVALID_TRANSITION"
  | "PRIVILEGE_ESCALATION"
  | "NOT_FOUND"
  | "INVALID_INPUT";

export type EngineError = {
  code: EngineErrorCode;
  message: string;
  /** Amitől függ, vagy ami hiányzik — a felület ezt mutatja meg. */
  blockedBy?: string[];
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: EngineError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(
  code: EngineErrorCode,
  message: string,
  blockedBy?: string[],
): Result<T> => ({ ok: false, error: { code, message, blockedBy } });

/* ── Dátum-segédek ───────────────────────────────────────────────────────── */

/** ISO dátum (YYYY-MM-DD) — időzóna-független, mert a nap a lényeg, nem az óra. */
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function addDays(iso: string, days: number): string {
  const d = parseDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

/** Egész napokban mért különbség (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000);
}

/* ── Terv generálása ─────────────────────────────────────────────────────── */

export type GeneratedPlan = {
  run: OnboardingRun;
  tasks: OnboardingTask[];
  dependencies: TaskDependency[];
  accessRequests: AccessRequest[];
  equipment: Equipment[];
  reminders: Reminder[];
  auditLogs: AuditLog[];
};

/**
 * Sablonból konkrét terv. Determinisztikus és AI-mentes: ugyanaz a bemenet
 * mindig ugyanazt a tervet adja. Az AI legfeljebb azt javasolja, MELYIK sablon
 * kerüljön ide — a terv tartalmát nem ő írja.
 *
 * @param idPrefix stabil azonosító-előtag, hogy a generált sorok
 *                 kiszámíthatóan hivatkozhassanak egymásra
 * @param now      a generálás időbélyege (kívülről adva, hogy tesztelhető legyen)
 */
export function generateOnboardingPlan(
  employee: Employee,
  template: RoleTemplate,
  idPrefix: string,
  now: string,
): GeneratedPlan {
  const runId = `${idPrefix}-run`;
  const taskId = (key: string) => `${idPrefix}-task-${key}`;

  const tasks: OnboardingTask[] = template.tasks.map((bp) => ({
    id: taskId(bp.key),
    runId,
    blueprintKey: bp.key,
    title: bp.title,
    description: bp.description,
    category: bp.category,
    owner: bp.owner,
    approver: bp.approver,
    // A sablon a kezdéshez képest ELŐRE számol, ezért kivonunk.
    dueDate: addDays(employee.startDate, -bp.dueOffsetDays),
    status: "PENDING",
    criticality: bp.criticality,
    system: bp.system,
  }));

  const dependencies: TaskDependency[] = template.tasks.flatMap((bp) =>
    (bp.dependsOn ?? []).map((dep) => ({
      taskId: taskId(bp.key),
      dependsOnTaskId: taskId(dep),
    })),
  );

  // Hozzáférés-igénylés minden olyan feladathoz, ami rendszert érint ÉS
  // jóváhagyóhoz van kötve. A státusz REQUESTED — az igénylés önmagában
  // nem jogosultság.
  const accessRequests: AccessRequest[] = template.tasks
    .filter((bp) => bp.system && bp.approver)
    .map((bp) => ({
      id: `${idPrefix}-acc-${bp.key}`,
      taskId: taskId(bp.key),
      runId,
      system: bp.system as string,
      requestedBy: "OnboardFlow",
      requestedAt: now,
      status: "REQUESTED" as AccessStatus,
      // Emelt jogosultság: nem IT ad rá engedélyt, hanem üzleti vagy
      // biztonsági felelős. Ezeket külön jelöljük a naplóban.
      privileged: bp.approver !== "IT",
    }));

  const equipment: Equipment[] = template.equipment.map((item, i) => ({
    id: `${idPrefix}-eq-${i}`,
    employeeId: employee.id,
    item,
    status: "PENDING",
  }));

  const reminders: Reminder[] = [
    {
      id: `${idPrefix}-rem-5`,
      runId,
      triggerOffsetDays: 5,
      message: `${employee.name} eszközei még nincsenek hozzárendelve.`,
      audience: "IT",
    },
    {
      id: `${idPrefix}-rem-2`,
      runId,
      triggerOffsetDays: 2,
      message: `${employee.name} hozzáférései közül több jóváhagyásra vár.`,
      audience: "Manager",
    },
    {
      id: `${idPrefix}-rem-0`,
      runId,
      triggerOffsetDays: 0,
      message: `${employee.name} ma kezd, és még vannak nyitott onboarding feladatok.`,
      audience: "HR",
    },
  ];

  const run: OnboardingRun = {
    id: runId,
    employeeId: employee.id,
    templateId: template.id,
    stage: "REMINDERS",
    createdAt: now,
  };

  const auditLogs: AuditLog[] = [
    {
      id: `${idPrefix}-audit-0`,
      who: "OnboardFlow",
      what: "Onboarding terv generálva",
      when: now,
      entity: "onboarding_runs",
      entityId: runId,
      newValue: {
        templateId: template.id,
        tasks: tasks.length,
        accessRequests: accessRequests.length,
      },
      privileged: false,
    },
  ];

  return { run, tasks, dependencies, accessRequests, equipment, reminders, auditLogs };
}

/* ── Függőségek ──────────────────────────────────────────────────────────── */

/**
 * Egy feladat csak akkor mozdulhat, ha minden előzménye elkészült.
 * Visszaadja a blokkoló feladatok CÍMÉT, hogy a felület meg tudja mutatni,
 * mire vár — a puszta „blokkolt” felirat használhatatlan.
 */
export function unmetDependencies(
  task: OnboardingTask,
  allTasks: OnboardingTask[],
  dependencies: TaskDependency[],
): string[] {
  const byId = new Map(allTasks.map((t) => [t.id, t]));
  return dependencies
    .filter((d) => d.taskId === task.id)
    .map((d) => byId.get(d.dependsOnTaskId))
    .filter((t): t is OnboardingTask => Boolean(t) && t!.status !== "COMPLETED")
    .map((t) => t.title);
}

/* ── Hozzáférés és jóváhagyás ────────────────────────────────────────────── */

/** Van-e érvényes, jóváhagyó döntés az igényléshez. */
export function hasApproval(request: AccessRequest, approvals: Approval[]): boolean {
  return approvals.some((a) => a.accessRequestId === request.id && a.decision === "APPROVED");
}

export function hasRejection(request: AccessRequest, approvals: Approval[]): boolean {
  return approvals.some((a) => a.accessRequestId === request.id && a.decision === "REJECTED");
}

/**
 * A hozzáférés-igénylés megengedett állapotátmenetei.
 *
 * Ez a rendszer legfontosabb szabálya. A PROVISIONING és a COMPLETED csak
 * jóváhagyás UTÁN érhető el — nincs olyan bemenet, amivel a kliens ezt
 * megkerülhetné, mert az API is ezen a függvényen megy át.
 */
const ACCESS_TRANSITIONS: Record<AccessStatus, AccessStatus[]> = {
  REQUESTED: ["APPROVED", "REJECTED"],
  APPROVED: ["PROVISIONING", "REJECTED"],
  PROVISIONING: ["COMPLETED", "REJECTED"],
  COMPLETED: [],
  REJECTED: ["REQUESTED"], // újraigényelhető, de újra jóvá kell hagyni
};

export function canTransitionAccess(
  request: AccessRequest,
  next: AccessStatus,
  approvals: Approval[],
): Result<AccessStatus> {
  const allowed = ACCESS_TRANSITIONS[request.status];
  if (!allowed.includes(next)) {
    return fail(
      "INVALID_TRANSITION",
      `A(z) ${request.system} igénylés nem léphet ${request.status} állapotból ${next} állapotba.`,
    );
  }

  // A kőkemény szabály: kiadott hozzáférés csak jóváhagyással létezhet.
  if ((next === "PROVISIONING" || next === "COMPLETED") && !hasApproval(request, approvals)) {
    return fail(
      "APPROVAL_REQUIRED",
      `A(z) ${request.system} hozzáférés nem adható ki jóváhagyás nélkül.`,
      [`${request.system} jóváhagyása`],
    );
  }

  // Újraigénylésnél a korábbi elutasítás nem maradhat „élő" jóváhagyásként.
  if (next === "REQUESTED" && hasApproval(request, approvals)) {
    return fail(
      "INVALID_TRANSITION",
      "Már jóváhagyott igénylés nem állítható vissza igényelt állapotba.",
    );
  }

  return ok(next);
}

/**
 * Emelt jogosultság kiadása külön, kifejezetten arra a szintre szóló
 * jóváhagyást igényel. IT-jóváhagyás nem elég egy biztonsági vagy pénzügyi
 * szintű hozzáféréshez — ez zárja ki a jogosultság-emelést.
 */
export function checkPrivilegeEscalation(
  request: AccessRequest,
  approvals: Approval[],
  requiredApprover: string | undefined,
): Result<true> {
  if (!request.privileged) return ok(true);
  const granted = approvals.find(
    (a) => a.accessRequestId === request.id && a.decision === "APPROVED",
  );
  if (!granted) {
    return fail("APPROVAL_REQUIRED", `A(z) ${request.system} emelt jogosultság jóváhagyásra vár.`);
  }
  if (requiredApprover && granted.approverTeam !== requiredApprover) {
    return fail(
      "PRIVILEGE_ESCALATION",
      `A(z) ${request.system} hozzáférést a(z) ${requiredApprover} csapatnak kell jóváhagynia, ` +
        `nem a(z) ${granted.approverTeam} csapatnak.`,
    );
  }
  return ok(true);
}

/* ── Feladat-állapot ─────────────────────────────────────────────────────── */

const TASK_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  PENDING: ["IN_PROGRESS", "BLOCKED", "COMPLETED"],
  IN_PROGRESS: ["COMPLETED", "BLOCKED"],
  BLOCKED: ["PENDING", "IN_PROGRESS"],
  COMPLETED: [],
};

/**
 * Feladat állapotváltása. Három kaput kell átlépni:
 *   1. az átmenet önmagában megengedett-e,
 *   2. minden előzmény elkészült-e,
 *   3. ha a feladathoz hozzáférés-igénylés tartozik, az jóvá van-e hagyva.
 */
export function canTransitionTask(
  task: OnboardingTask,
  next: TaskStatus,
  ctx: {
    allTasks: OnboardingTask[];
    dependencies: TaskDependency[];
    accessRequests: AccessRequest[];
    approvals: Approval[];
  },
): Result<TaskStatus> {
  const allowed = TASK_TRANSITIONS[task.status];
  if (!allowed.includes(next)) {
    return fail(
      "INVALID_TRANSITION",
      `A(z) „${task.title}” feladat nem léphet ${task.status} állapotból ${next} állapotba.`,
    );
  }

  if (next === "IN_PROGRESS" || next === "COMPLETED") {
    const unmet = unmetDependencies(task, ctx.allTasks, ctx.dependencies);
    if (unmet.length > 0) {
      return fail(
        "DEPENDENCY_UNMET",
        `A(z) „${task.title}” feladat előfeltételei még nincsenek készen.`,
        unmet,
      );
    }
  }

  if (next === "COMPLETED") {
    const request = ctx.accessRequests.find((r) => r.taskId === task.id);
    if (request && !hasApproval(request, ctx.approvals)) {
      return fail(
        "APPROVAL_REQUIRED",
        `A(z) „${task.title}” feladat nem zárható le, amíg a(z) ${request.system} ` +
          "hozzáférés jóváhagyása hiányzik.",
        [`${request.system} jóváhagyása`],
      );
    }
  }

  return ok(next);
}

/* ── Kilépési lépés ──────────────────────────────────────────────────────── */

/**
 * A hozzáférés-visszavonás és a kulcscsere csak azután zárható le, hogy a
 * tulajdonjogok és a folyamatban lévő ügyek át lettek adva — fordított
 * függőség a belépéshez képest, de ugyanaz az elv: ami előbb kell, annak előbb
 * KELL megtörténnie.
 *
 * 🔒 Ez a szabály korábban
 * kizárólag az `app/api/offboarding/[employeeId]/route.ts` route-ba volt
 * beírva, a szabálymotoron KÍVÜL — ezért egyetlen teszt sem fedte, és a
 * Supabase-ág sem örökölte volna. Emellett a route a bejövő `status` mezőt
 * ellenőrzés nélkül fogadta el (`body.status as TaskStatus`), tehát
 * tetszőleges sztring eltárolható és megjelenhetett volna a felületen.
 */
const OFFBOARDING_GUARDED_KEYS = new Set(["disableAccess", "credentialRemoval"]);
const OFFBOARDING_PREREQUISITE_KEYS = new Set(["transferOwnership", "handover"]);

export function canTransitionOffboardingStep(
  step: OffboardingStep,
  next: TaskStatus,
  allSteps: OffboardingStep[],
): Result<TaskStatus> {
  const allowed = TASK_TRANSITIONS[step.status];
  if (!allowed.includes(next)) {
    return fail(
      "INVALID_TRANSITION",
      `A(z) „${step.title}” lépés nem léphet ${step.status} állapotból ${next} állapotba.`,
    );
  }

  if (next === "COMPLETED" && OFFBOARDING_GUARDED_KEYS.has(step.key)) {
    const unmet = allSteps.filter(
      (s) => OFFBOARDING_PREREQUISITE_KEYS.has(s.key) && s.status !== "COMPLETED",
    );
    if (unmet.length > 0) {
      return fail(
        "DEPENDENCY_UNMET",
        `A(z) „${step.title}” nem zárható le, amíg az átadás nem történt meg. ` +
          "Utána már nem lenne miből átadni.",
        unmet.map((s) => s.title),
      );
    }
  }

  return ok(next);
}

/* ── Haladás ─────────────────────────────────────────────────────────────── */

/**
 * Készültség számítása. A százalék a kritikussággal SÚLYOZOTT: egy hiányzó CRM
 * hozzáférés többet nyom, mint egy elmaradt márkamappa. Enélkül a „95% kész”
 * elfedné, hogy a belépő nem tud dolgozni.
 */
const WEIGHT: Record<Criticality, number> = { high: 3, medium: 2, low: 1 };

export function recalcRunProgress(
  run: OnboardingRun,
  tasks: OnboardingTask[],
  ctx?: { dependencies: TaskDependency[]; accessRequests: AccessRequest[]; approvals: Approval[] },
): RunProgress {
  const runTasks = tasks.filter((t) => t.runId === run.id);
  const total = runTasks.length;
  const completed = runTasks.filter((t) => t.status === "COMPLETED").length;

  const totalWeight = runTasks.reduce((s, t) => s + WEIGHT[t.criticality], 0);
  const doneWeight = runTasks
    .filter((t) => t.status === "COMPLETED")
    .reduce((s, t) => s + WEIGHT[t.criticality], 0);

  const criticalMissing = runTasks
    .filter((t) => t.criticality === "high" && t.status !== "COMPLETED")
    .map((t) => t.title);

  // Blokkoltnak azt számoljuk, ami MOST nem vihető előre — akár függőség,
  // akár hiányzó jóváhagyás miatt.
  let blocked = 0;
  if (ctx) {
    blocked = runTasks.filter((t) => {
      if (t.status === "COMPLETED") return false;
      const check = canTransitionTask(t, "COMPLETED", {
        allTasks: tasks,
        dependencies: ctx.dependencies,
        accessRequests: ctx.accessRequests,
        approvals: ctx.approvals,
      });
      return !check.ok && check.error.code !== "INVALID_TRANSITION";
    }).length;
  }

  return {
    runId: run.id,
    percentReady: totalWeight === 0 ? 0 : Math.round((doneWeight / totalWeight) * 100),
    completed,
    total,
    missing: total - completed,
    criticalMissing,
    blocked,
  };
}

/**
 * Tervezett készültség a kezdés napjára.
 *
 * NEM ugyanaz, mint a jelenlegi állapot: azt mondja meg, mennyi lesz készen az
 * első munkanapon, HA a terv tartja magát. Ami a kezdés után esedékes (például
 * a harmincnapos visszajelzés), az nem hiányzik a kezdés napján — ezért nem is
 * számít bele. A frissen generált terv ezt a számot mutatja, mert a jelenlegi
 * készültsége nyilván nulla.
 */
export function projectedReadinessAtStart(
  tasks: OnboardingTask[],
  startDate: string,
): number {
  const total = tasks.reduce((s, t) => s + WEIGHT[t.criticality], 0);
  if (total === 0) return 0;
  const byStart = tasks
    .filter((t) => t.dueDate <= startDate)
    .reduce((s, t) => s + WEIGHT[t.criticality], 0);
  return Math.round((byStart / total) * 100);
}

/**
 * A folyamat állomása a tényleges állapotból, nem kézzel állítva. Így a
 * felület nem tud „READY"-t mutatni olyan folyamatra, amin van nyitott feladat.
 */
export function deriveStage(progress: RunProgress): RunStage {
  if (progress.total === 0) return "TASK_GENERATION";
  if (progress.completed === progress.total) return "READY";
  if (progress.criticalMissing.length > 0) return "APPROVALS";
  if (progress.completed === 0) return "TASK_GENERATION";
  return "REMINDERS";
}

/* ── Napló ───────────────────────────────────────────────────────────────── */

/**
 * Naplóbejegyzés készítése. Nem opcionális mellékhatás: minden mutáló művelet
 * ugyanabban a hívásban hozza létre, és jogosultságot érintő változásnál a
 * `privileged` jelölés kötelező.
 */
export function auditEntry(input: {
  id: string;
  who: string;
  what: string;
  when: string;
  entity: string;
  entityId: string;
  oldValue?: unknown;
  newValue?: unknown;
  privileged?: boolean;
}): AuditLog {
  const privileged =
    input.privileged ?? (input.entity === "access_requests" || input.entity === "approvals");
  return {
    id: input.id,
    who: input.who,
    what: input.what,
    when: input.when,
    entity: input.entity,
    entityId: input.entityId,
    oldValue: input.oldValue,
    newValue: input.newValue,
    privileged,
  };
}

/* ── Emlékeztetők ────────────────────────────────────────────────────────── */

export type FiredReminder = Reminder & { dueOn: string; reason: string };

/**
 * Emlékeztető-szimuláció: melyik emlékeztető szólalna meg egy adott napon, és
 * MIÉRT. A „miért” a lényeg — egy emlékeztető, ami nem mondja meg, mi hiányzik,
 * csak zaj.
 */
export function simulateReminders(
  run: OnboardingRun,
  employee: Employee,
  tasks: OnboardingTask[],
  reminders: Reminder[],
  progress: RunProgress,
): FiredReminder[] {
  const runTasks = tasks.filter((t) => t.runId === run.id);

  return reminders
    .filter((r) => r.runId === run.id)
    .map((r) => {
      const dueOn = addDays(employee.startDate, -r.triggerOffsetDays);
      let reason: string;

      if (r.triggerOffsetDays === 5) {
        const openEquipment = runTasks.filter(
          (t) => t.category === "EQUIPMENT" && t.status !== "COMPLETED",
        );
        reason =
          openEquipment.length > 0
            ? `Nyitott eszközfeladat: ${openEquipment.map((t) => t.title).join(", ")}.`
            : "Az eszközök rendben, nincs teendő.";
      } else if (r.triggerOffsetDays === 2) {
        const pendingAccess = runTasks.filter(
          (t) => t.category === "ACCESS" && t.status !== "COMPLETED",
        );
        reason =
          pendingAccess.length > 0
            ? `Jóváhagyásra vár: ${pendingAccess.map((t) => t.system ?? t.title).join(", ")}.`
            : "Minden hozzáférés kiadva.";
      } else {
        reason =
          progress.missing > 0
            ? `${progress.missing} onboarding feladat nyitott a kezdés napján.`
            : "Minden feladat lezárva, a belépő készen áll.";
      }

      return { ...r, dueOn, reason };
    })
    .sort((a, b) => b.triggerOffsetDays - a.triggerOffsetDays);
}

/**
 * A `run.id`-ból visszaállítja azt az `idPrefix`-et, amiből
 * `generateOnboardingPlan` létrehozta (`runId = ${idPrefix}-run` fent).
 *
 * MIÉRT KELL: a demó-adapter a látogató sütijében csak a receptet (munkatárs
 * + sablon + időpont) tárolja, a tervet minden olvasásnál újraszámolja —
 * ehhez ugyanaz az `idPrefix` kell, mint az eredeti generáláskor. Amit viszont
 * kap, az a kész `run.id`, ami MÁR `-run` végződésű. Enélkül a függvény
 * nélkül ezt a levágást inline, tesztelhetetlen string-műtétként kellene
 * elvégezni az adapterben — pontosan ez okozott egy valódi 404-et élő
 * teszten: a duplán ráfűzött „-run” miatt minden levezetett azonosító
 * (feladat, igénylés, emlékeztető) eltért az eredetitől.
 */
export function idPrefixFromRunId(runId: string): string {
  const suffix = "-run";
  return runId.endsWith(suffix) ? runId.slice(0, -suffix.length) : runId;
}
