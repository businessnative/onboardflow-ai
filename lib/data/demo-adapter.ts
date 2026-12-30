import { generateOnboardingPlan, idPrefixFromRunId } from "../domain/engine";
import { templateById } from "../domain/role-templates";
import { buildSeed, todayIso } from "../domain/seed";
import type {
  AccessRequest,
  AuditLog,
  DataSnapshot,
  Equipment,
  OffboardingRun,
  OnboardingRun,
  OnboardingTask,
  Reminder,
  TaskDependency,
} from "../domain/types";
import { readState, resetState, writeState, type DemoState } from "../session";
import type { DataAdapter, WriteOps } from "./adapter";

/**
 * A nyilvános bemutató adatrétege.
 *
 * Az állapot a látogató SÜTIJÉBEN él, nem szerver-memóriában — lásd a
 * `lib/session.ts` fejrészét arról, miért bukott meg az eredeti,
 * modulszintű `Map`-es változat élő teszten (a Next.js route-onként külön
 * csomagba fordít, ezért egy ilyen Map nem ugyanaz a példány két route között).
 *
 * A pillanatkép minden olvasásnál ÚJRAÉPÜL a seedből + a látogató receptjeiből
 * és patcheiből — sosem mutálódik megosztott állapot, ezért egyetlen látogató
 * sem tudja elrontani a másikét.
 */

/** A seed napi gyorsítótára — naponta egyszer épül, nem kérésenként. */
let cachedDay = "";
let cachedSeed: DataSnapshot | null = null;

function seedForToday(): DataSnapshot {
  const today = todayIso();
  if (cachedSeed && cachedDay === today) return cachedSeed;
  cachedDay = today;
  cachedSeed = buildSeed(today);
  return cachedSeed;
}

/**
 * A közös seed + a látogató receptjei és patchei egyetlen olvasható
 * pillanatképpé fésülve.
 *
 * A receptek (munkatárs + sablon + generálás időpontja) NEM tárolják a tervet
 * magát — a `generateOnboardingPlan` determinisztikus, ezért a terv minden
 * olvasásnál újraszámolható. Ez a döntés tartja a sütit kicsiben.
 */
function buildSnapshot(seed: DataSnapshot, state: DemoState): DataSnapshot {
  const genTasks: OnboardingTask[] = [];
  const genDeps: TaskDependency[] = [];
  const genAccess: AccessRequest[] = [];
  const genEquipment: Equipment[] = [];
  const genReminders: Reminder[] = [];
  const genAudit: AuditLog[] = [];
  const genEmployees: DataSnapshot["employees"] = [];
  const genRuns: OnboardingRun[] = [];

  for (const recipe of state.recipes) {
    const template = templateById(recipe.templateId);
    if (!template) continue; // ismeretlen/törölt sablon — csendben kihagyjuk

    const plan = generateOnboardingPlan(recipe.employee, template, recipe.idPrefix, recipe.generatedAt);
    genEmployees.push(recipe.employee);
    genRuns.push(plan.run);
    genTasks.push(...plan.tasks);
    genDeps.push(...plan.dependencies);
    genAccess.push(...plan.accessRequests);
    genEquipment.push(...plan.equipment);
    genReminders.push(...plan.reminders);
    genAudit.push(...plan.auditLogs);
  }

  let onboardingTasks = [...seed.onboardingTasks, ...genTasks];
  let accessRequests = [...seed.accessRequests, ...genAccess];
  const approvals = [...seed.approvals];
  // Mély másolat kell: a kilépési lépések tömbjét a patch elem-szinten módosítja.
  let offboardingRuns: OffboardingRun[] = seed.offboardingRuns.map((run) => ({
    ...run,
    steps: run.steps.map((step) => ({ ...step })),
  }));
  const auditLogs: AuditLog[] = [...seed.auditLogs, ...genAudit];

  for (const patch of state.patches) {
    switch (patch.t) {
      case "approval":
        approvals.push({
          id: patch.id,
          accessRequestId: patch.accessRequestId,
          approverTeam: patch.approverTeam,
          decision: patch.decision,
          decidedBy: patch.decidedBy,
          decidedAt: patch.decidedAt,
          note: patch.note,
        });
        break;

      case "task":
        onboardingTasks = onboardingTasks.map((t) =>
          t.id === patch.taskId ? { ...t, status: patch.status, completedAt: patch.completedAt } : t,
        );
        break;

      case "access":
        accessRequests = accessRequests.map((r) =>
          r.id === patch.accessRequestId ? { ...r, status: patch.status } : r,
        );
        break;

      case "offboard":
        offboardingRuns = offboardingRuns.map((run) =>
          run.employeeId === patch.employeeId
            ? {
                ...run,
                steps: run.steps.map((s) => (s.key === patch.stepKey ? { ...s, status: patch.status } : s)),
              }
            : run,
        );
        break;

      case "audit":
        auditLogs.push({
          id: patch.id,
          who: patch.who,
          what: patch.what,
          when: patch.when,
          entity: patch.entity,
          entityId: patch.entityId,
          oldValue: patch.oldValue,
          newValue: patch.newValue,
          privileged: patch.privileged,
        });
        break;
    }
  }

  // A legfrissebb bejegyzés elöl.
  auditLogs.sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0));

  return {
    // Törzsadat: a bemutatóban nem írható.
    departments: seed.departments,
    roles: seed.roles,
    roleTemplates: seed.roleTemplates,
    knowledgeDocuments: seed.knowledgeDocuments,

    employees: [...seed.employees, ...genEmployees],
    onboardingRuns: [...seed.onboardingRuns, ...genRuns],
    onboardingTasks,
    taskDependencies: [...seed.taskDependencies, ...genDeps],
    accessRequests,
    approvals,
    equipment: [...seed.equipment, ...genEquipment],
    reminders: [...seed.reminders, ...genReminders],
    auditLogs,
    offboardingRuns,
  };
}

/**
 * A `WriteOps` metódusait a süti-barát `Patch` alakra fordítja.
 *
 * `addTasks` / `addDependencies` / `addAccessRequests` / `addEquipment` /
 * `addReminders` NO-OP: ezek a generálási recept (munkatárs + sablon +
 * időpont) determinisztikus következményei, `buildSnapshot` újraszámolja
 * őket — tárolásuk csak duplikáció lenne. Ha valaha ezek bármelyikét a
 * generáláson KÍVÜLI helyről is meghívnák, itt kellene bővíteni.
 *
 * `patchRun` / `patchEquipment`: jelenleg egyetlen route sem hívja (a
 * `run.stage`-et a felület a haladásból származtatja, eszköz-állapot
 * módosító végpont még nincs) — no-op, dokumentálva, hogy ne tűnjön hibának.
 */
function makeOps(snapshot: DataSnapshot, state: DemoState): WriteOps {
  let pendingEmployee: DataSnapshot["employees"][number] | undefined;
  let pendingRun: OnboardingRun | undefined;

  return {
    snapshot,

    addEmployee: (row) => {
      pendingEmployee = row;
    },
    addRun: (row) => {
      pendingRun = row;
      // A recept csak akkor íródik, ha MINDKETTŐ megvan (lásd feljebb).
      if (pendingEmployee) {
        state.recipes.push({
          idPrefix: idPrefixFromRunId(row.id),
          employee: pendingEmployee,
          templateId: row.templateId,
          generatedAt: row.createdAt,
        });
      }
    },
    addTasks: () => {},
    addDependencies: () => {},
    addAccessRequests: () => {},
    addEquipment: () => {},
    addReminders: () => {},
    addOffboarding: () => {}, // a demóban látogató nem indíthat kilépést

    addApproval: (row) => {
      state.patches.push({
        t: "approval",
        id: row.id,
        accessRequestId: row.accessRequestId,
        approverTeam: row.approverTeam,
        decision: row.decision,
        decidedBy: row.decidedBy,
        decidedAt: row.decidedAt,
        note: row.note,
      });
    },
    addAudit: (row) => {
      state.patches.push({
        t: "audit",
        id: row.id,
        who: row.who,
        what: row.what,
        when: row.when,
        entity: row.entity,
        entityId: row.entityId,
        oldValue: row.oldValue,
        newValue: row.newValue,
        privileged: row.privileged,
      });
    },

    patchTask: (id, patch) => {
      state.patches.push({
        t: "task",
        taskId: id,
        status: patch.status ?? "PENDING",
        completedAt: patch.completedAt,
      });
    },
    patchAccessRequest: (id, patch) => {
      state.patches.push({ t: "access", accessRequestId: id, status: patch.status ?? "REQUESTED" });
    },
    patchRun: () => {},
    patchEquipment: () => {},
    patchOffboarding: (id, patch) => {
      const run = snapshot.offboardingRuns.find((r) => r.id === id);
      const newSteps = patch.steps;
      if (!run || !newSteps) return;
      // A route mindig a TELJES, frissített tömböt adja át — itt csak azt a
      // lépést emeljük ki, ami tényleg változott, hogy a patch pár bájt maradjon.
      for (const step of newSteps) {
        const before = run.steps.find((s) => s.key === step.key);
        if (before && before.status !== step.status) {
          state.patches.push({
            t: "offboard",
            employeeId: run.employeeId,
            stepKey: step.key,
            status: step.status,
          });
        }
      }
    },
  };
}

export const demoAdapter: DataAdapter = {
  name: "demo",

  async read() {
    const state = await readState();
    return buildSnapshot(seedForToday(), state);
  },

  async write(fn) {
    return writeState(async (state) => {
      const snapshot = buildSnapshot(seedForToday(), state);
      const ops = makeOps(snapshot, state);
      return fn(ops);
    });
  },

  async reset() {
    await resetState();
  },

  async diagnostics() {
    const state = await readState();
    return { droppedAuditCount: state.droppedAuditCount };
  },
};
