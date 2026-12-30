import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { SectionHeading } from "@/components/SectionHeading";
import {
  AccessBadge,
  CriticalityMark,
  Empty,
  Kpi,
  KpiGrid,
  Notice,
  ProgressBar,
  TaskBadge,
} from "@/components/Status";
import { TaskActions } from "@/components/TaskActions";
import { ReminderPanel } from "@/components/ReminderPanel";
import { loadRun } from "@/lib/queries";
import { todayIso } from "@/lib/domain/seed";
import { simulateReminders } from "@/lib/domain/engine";
import {
  CATEGORY_LABEL,
  STAGE_LABEL,
  TEAM_LABEL,
  formatDate,
  relativeDays,
} from "@/lib/view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ runId: string }>;
}): Promise<Metadata> {
  const { runId } = await params;
  const data = await loadRun(runId);
  return { title: data ? `${data.view.employee.name} onboardingja` : "Onboarding" };
}

export default async function RunDetailPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const data = await loadRun(runId);
  if (!data) notFound();

  const { snapshot, view } = data;
  const { employee, progress, tasks } = view;
  const today = todayIso();

  const equipment = snapshot.equipment.filter((e) => e.employeeId === employee.id);
  const template = snapshot.roleTemplates.find((t) => t.id === view.run.templateId);
  const reminders = simulateReminders(
    view.run,
    employee,
    snapshot.onboardingTasks,
    snapshot.reminders,
    progress,
  );

  const openTasks = tasks.filter((t) => t.status !== "COMPLETED");
  const doneTasks = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <div className="page is-wide">
      <Link href="/manager" className="back-link">
        <Icon name="arrow-left" /> Vissza a vezetői irányítópultra
      </Link>

      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="user-check" />
        </div>
        <h2>{employee.name}</h2>
      </div>
      <p className="page-subtitle">
        {employee.roleTitle} · {view.departmentName} · kezdés {formatDate(employee.startDate)} (
        {relativeDays(today, employee.startDate)})
      </p>
      <div className="accent-line" />

      <KpiGrid>
        <Kpi
          label="Készültség"
          value={`${progress.percentReady}%`}
          tone={progress.criticalMissing.length > 0 ? "warn" : undefined}
        />
        <Kpi label="Kész" value={String(progress.completed)} note={`${progress.total} feladatból`} />
        <Kpi label="Hiányzik" value={String(progress.missing)} />
        <Kpi
          label="Kritikus hiány"
          value={String(progress.criticalMissing.length)}
          tone={progress.criticalMissing.length > 0 ? "danger" : undefined}
        />
      </KpiGrid>

      <div style={{ marginBottom: 24 }}>
        <ProgressBar
          percent={progress.percentReady}
          criticalMissing={progress.criticalMissing.length}
          label={`${STAGE_LABEL[view.stage]} · ${progress.blocked} feladat vár valamire`}
        />
      </div>

      {progress.criticalMissing.length > 0 ? (
        <Notice variant="danger" title="Ezek nélkül nem tud dolgozni a kezdés napján">
          {progress.criticalMissing.join(" · ")}
        </Notice>
      ) : (
        <Notice variant="ok" title="Minden kritikus elem megvan">
          A belépő a kezdés napján munkába tud állni.
        </Notice>
      )}

      <SectionHeading icon="list-checks">Nyitott feladatok</SectionHeading>
      {openTasks.length === 0 ? (
        <Empty>Minden feladat lezárva.</Empty>
      ) : (
        <div className="task-list">
          {openTasks.map((task) => (
            <div
              key={task.id}
              className={task.blockedBy.length > 0 ? "task-row is-blocked" : "task-row"}
            >
              <div className="task-main">
                <p className="task-title">{task.title}</p>
                <p className="task-desc">{task.description}</p>
                <div className="task-meta">
                  <span>{CATEGORY_LABEL[task.category]}</span>
                  <span>gazda: {TEAM_LABEL[task.owner]}</span>
                  {task.approver ? <span>jóváhagyó: {TEAM_LABEL[task.approver]}</span> : null}
                  <span>határidő: {formatDate(task.dueDate)}</span>
                  <CriticalityMark level={task.criticality} />
                </div>
                {task.blockedBy.length > 0 ? (
                  <p className="task-blocked-note">
                    <Icon name="triangle-alert" />
                    Vár erre: {task.blockedBy.join(", ")}
                  </p>
                ) : null}
              </div>

              <div className="task-side">
                <TaskBadge status={task.status} />
                {task.accessRequest ? <AccessBadge status={task.accessRequest.status} /> : null}
                <TaskActions
                  taskId={task.id}
                  accessRequestId={task.accessRequest?.id}
                  canComplete={task.canComplete}
                  needsApproval={Boolean(task.accessRequest) && !task.approved}
                  isDone={false}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="split">
        <div>
          <SectionHeading icon="bell">Emlékeztetők</SectionHeading>
          <ReminderPanel runId={view.run.id} reminders={reminders} today={today} />
        </div>

        <div>
          <SectionHeading icon="package">Eszközök</SectionHeading>
          {equipment.length === 0 ? (
            <Empty>Nincs rögzített eszköz.</Empty>
          ) : (
            <div className="stack">
              {equipment.map((e) => (
                <div key={e.id} className="stack-row">
                  <div className="stack-row-head">
                    <span className="stack-row-title">{e.item}</span>
                    <span className="cell-mono">{e.serial ?? "nincs kiadva"}</span>
                  </div>
                  <p className="stack-row-body">
                    {e.status === "ASSIGNED"
                      ? "Kiadva"
                      : e.status === "RETURNED"
                        ? "Visszavéve"
                        : "Előkészítésre vár"}
                  </p>
                </div>
              ))}
            </div>
          )}

          {template ? (
            <>
              <SectionHeading icon="graduation-cap">Képzés</SectionHeading>
              <div className="chip-row">
                {template.training.map((t) => (
                  <span key={t} className="chip">
                    {t}
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {doneTasks.length > 0 ? (
        <>
          <SectionHeading icon="check">Elkészült feladatok</SectionHeading>
          <div className="task-list">
            {doneTasks.map((task) => (
              <div key={task.id} className="task-row is-done">
                <div className="task-main">
                  <p className="task-title">{task.title}</p>
                  <div className="task-meta">
                    <span>{CATEGORY_LABEL[task.category]}</span>
                    <span>gazda: {TEAM_LABEL[task.owner]}</span>
                    {task.completedAt ? <span>lezárva: {formatDate(task.completedAt)}</span> : null}
                  </div>
                </div>
                <div className="task-side">
                  <TaskBadge status={task.status} />
                  {task.accessRequest ? <AccessBadge status={task.accessRequest.status} /> : null}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
