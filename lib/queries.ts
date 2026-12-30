import { getAdapter } from "./data/adapter";
import {
  canTransitionTask,
  daysBetween,
  deriveStage,
  hasApproval,
  recalcRunProgress,
  unmetDependencies,
} from "./domain/engine";
import { todayIso } from "./domain/seed";
import type {
  AccessRequest,
  DataSnapshot,
  Employee,
  OnboardingRun,
  OnboardingTask,
  RunProgress,
  RunStage,
} from "./domain/types";

/**
 * Nézetmodellek összeállítása.
 *
 * A lapok NEM számolnak: itt áll össze minden, amit megjelenítenek. Ettől
 * egyetlen helyen dől el, mit jelent az, hogy „blokkolt" vagy „készen áll" —
 * és a HR meg a vezetői nézet nem tud eltérő számot mutatni ugyanarról.
 */

export type TaskView = OnboardingTask & {
  /** Mire vár a feladat. Üres, ha semmire. */
  blockedBy: string[];
  /** A feladathoz tartozó hozzáférés-igénylés, ha van. */
  accessRequest?: AccessRequest;
  /** Jóvá van-e hagyva a hozzá tartozó igénylés. */
  approved: boolean;
  /** Most lezárható-e. A gomb ebből tiltódik, nem a felület találgatásából. */
  canComplete: boolean;
};

export type RunView = {
  run: OnboardingRun;
  employee: Employee;
  manager?: Employee;
  departmentName: string;
  progress: RunProgress;
  stage: RunStage;
  tasks: TaskView[];
  /** Napok a kezdésig. Negatív, ha már belépett. */
  daysToStart: number;
};

/* ── Összeállítók ────────────────────────────────────────────────────────── */

export function buildTaskViews(snapshot: DataSnapshot, runId: string): TaskView[] {
  const tasks = snapshot.onboardingTasks.filter((t) => t.runId === runId);

  return tasks.map((task) => {
    const accessRequest = snapshot.accessRequests.find((r) => r.taskId === task.id);
    const approved = accessRequest ? hasApproval(accessRequest, snapshot.approvals) : true;
    const blockedBy = unmetDependencies(task, snapshot.onboardingTasks, snapshot.taskDependencies);

    const check = canTransitionTask(task, "COMPLETED", {
      allTasks: snapshot.onboardingTasks,
      dependencies: snapshot.taskDependencies,
      accessRequests: snapshot.accessRequests,
      approvals: snapshot.approvals,
    });

    // A hiányzó jóváhagyás is „mire vár" — a felületen ugyanúgy meg kell jelennie,
    // mint egy teljesítetlen előfeltételnek.
    const waiting = [...blockedBy];
    if (accessRequest && !approved && task.status !== "COMPLETED") {
      waiting.push(`${accessRequest.system} jóváhagyása`);
    }

    return {
      ...task,
      blockedBy: waiting,
      accessRequest,
      approved,
      canComplete: check.ok,
    };
  });
}

export function buildRunView(
  snapshot: DataSnapshot,
  run: OnboardingRun,
  today: string,
): RunView | null {
  const employee = snapshot.employees.find((e) => e.id === run.employeeId);
  if (!employee) return null;

  const progress = recalcRunProgress(run, snapshot.onboardingTasks, {
    dependencies: snapshot.taskDependencies,
    accessRequests: snapshot.accessRequests,
    approvals: snapshot.approvals,
  });

  return {
    run,
    employee,
    manager: snapshot.employees.find((e) => e.id === employee.managerId),
    departmentName:
      snapshot.departments.find((d) => d.id === employee.departmentId)?.name ?? "Ismeretlen",
    progress,
    stage: deriveStage(progress),
    tasks: buildTaskViews(snapshot, run.id),
    daysToStart: daysBetween(today, employee.startDate),
  };
}

/* ── Belépési pontok a lapokhoz ──────────────────────────────────────────── */

export async function loadSnapshot(): Promise<DataSnapshot> {
  const adapter = await getAdapter();
  return adapter.read();
}

export async function loadRuns(): Promise<{ snapshot: DataSnapshot; runs: RunView[]; today: string }> {
  const snapshot = await loadSnapshot();
  const today = todayIso();

  const runs = snapshot.onboardingRuns
    .map((run) => buildRunView(snapshot, run, today))
    .filter((v): v is RunView => v !== null)
    // A legközelebbi kezdés elöl — ez a HR és a vezető sürgősségi sorrendje.
    .sort((a, b) => a.employee.startDate.localeCompare(b.employee.startDate));

  return { snapshot, runs, today };
}

export async function loadRun(runId: string): Promise<{ snapshot: DataSnapshot; view: RunView } | null> {
  const snapshot = await loadSnapshot();
  const run = snapshot.onboardingRuns.find((r) => r.id === runId);
  if (!run) return null;
  const view = buildRunView(snapshot, run, todayIso());
  return view ? { snapshot, view } : null;
}

/* ── Összesítők ──────────────────────────────────────────────────────────── */

export type Kpis = {
  activeRuns: number;
  averageReadiness: number;
  openTasks: number;
  criticalMissing: number;
  /** Átlagos napszám a terv elkészítésétől a készenlétig, a lezárt folyamatokból. */
  averageTimeToReady: number | null;
  /** Hány lezárt folyamat ért készre a kezdés napjáig. */
  onTimeRatio: number | null;
};

export function computeKpis(runs: RunView[]): Kpis {
  const active = runs.filter((r) => r.stage !== "READY");
  const finished = runs.filter((r) => r.stage === "READY");

  const averageReadiness =
    runs.length === 0
      ? 0
      : Math.round(runs.reduce((s, r) => s + r.progress.percentReady, 0) / runs.length);

  const timeToReady = finished
    .map((r) => {
      const done = r.tasks
        .filter((t) => t.completedAt)
        .map((t) => t.completedAt as string)
        .sort();
      if (done.length === 0) return null;
      return daysBetween(r.run.createdAt, done[done.length - 1]);
    })
    .filter((d): d is number => d !== null);

  // „Időben zárult" = a kezdés napjáig minden kritikus feladat készen volt.
  const onTime = finished.filter((r) =>
    r.tasks
      .filter((t) => t.criticality === "high")
      .every((t) => (t.completedAt ?? "9999-12-31") <= r.employee.startDate),
  ).length;

  return {
    activeRuns: active.length,
    averageReadiness,
    openTasks: runs.reduce((s, r) => s + r.progress.missing, 0),
    criticalMissing: runs.reduce((s, r) => s + r.progress.criticalMissing.length, 0),
    averageTimeToReady:
      timeToReady.length === 0
        ? null
        : Math.round(timeToReady.reduce((a, b) => a + b, 0) / timeToReady.length),
    onTimeRatio: finished.length === 0 ? null : Math.round((onTime / finished.length) * 100),
  };
}
