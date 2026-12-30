import type { Metadata } from "next";
import Link from "next/link";
import { AssistantPanel } from "@/components/AssistantPanel";
import { Icon } from "@/components/Icon";
import { SectionHeading } from "@/components/SectionHeading";
import {
  CriticalityMark,
  Empty,
  Notice,
  ProgressBar,
  TaskBadge,
} from "@/components/Status";
import { DEMO_COMPANY } from "@/content/brand";
import { loadRuns } from "@/lib/queries";
import { CATEGORY_LABEL, TEAM_LABEL, formatDate, relativeDays } from "@/lib/view";

export const metadata: Metadata = { title: "Munkatársi portál" };

/**
 * Az új munkatárs nézete.
 *
 * A bemutatóban Kovács Anna szemével nézzük. Ez a nézet SZŰKEBB, mint a HR-é:
 * a belépő nem lát más folyamatot, nem lát naplót, és nem tud jóváhagyni. Ami
 * rá tartozik, azt látja — ami nem, azt nem.
 */
const PORTAL_EMPLOYEE_ID = "emp-kovacs-anna";

export default async function NewHirePortalPage() {
  const { runs, snapshot, today } = await loadRuns();
  const view = runs.find((r) => r.employee.id === PORTAL_EMPLOYEE_ID) ?? runs[0];

  if (!view) {
    return (
      <div className="page">
        <Empty>Nincs megjeleníthető folyamat.</Empty>
      </div>
    );
  }

  const { employee, progress, tasks } = view;
  const template = snapshot.roleTemplates.find((t) => t.id === view.run.templateId);

  // A belépő SAJÁT teendői. Amit az IT vagy a HR intéz, az nem az ő listájára tartozik.
  const ownTasks = tasks.filter((t) => t.category === "TRAINING" || t.owner === "Manager");
  const preparedForYou = tasks.filter((t) => t.category === "ACCESS" || t.category === "EQUIPMENT");

  const colleagues = snapshot.employees
    .filter((e) => e.departmentId === employee.departmentId && e.id !== employee.id && !e.exitDate)
    .slice(0, 5);

  const equipment = snapshot.equipment.filter((e) => e.employeeId === employee.id);

  return (
    <div className="page is-wide">
      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="compass" />
        </div>
        <h2>Szia, {employee.name.split(" ")[1] ?? employee.name}</h2>
      </div>
      <p className="page-subtitle">
        {employee.roleTitle} · {view.departmentName} · az első munkanapod{" "}
        {formatDate(employee.startDate)} ({relativeDays(today, employee.startDate)})
      </p>
      <div className="accent-line" />

      <SectionHeading icon="sun">Ma</SectionHeading>
      {view.daysToStart > 0 ? (
        <Notice variant="accent" icon="calendar-clock" title={`${view.daysToStart} nap a kezdésig`}>
          Addig nincs teendőd. Amint a céges e-mail címed elkészül, arra küldjük a belépési
          tudnivalókat. Ha valami nem világos, kérdezd meg lent az asszisztenst.
        </Notice>
      ) : (
        <Notice variant="ok" icon="check" title="Már elkezdted a munkát">
          Ha valami hiányzik, szólj a vezetődnek — a rendszer is jelzi neki.
        </Notice>
      )}

      <div style={{ marginBottom: 24 }}>
        <ProgressBar
          percent={progress.percentReady}
          criticalMissing={progress.criticalMissing.length}
          label="Az indulásod készültsége"
        />
      </div>

      {progress.criticalMissing.length > 0 ? (
        <Notice variant="warn" title="Ez még hiányzik az induláshoz">
          {progress.criticalMissing.join(" · ")}. Nem neked kell intézned: a felelős csapat és a
          vezetőd is látja, és emlékeztetőt kap róla.
        </Notice>
      ) : null}

      <div className="split">
        <div>
          <SectionHeading icon="list-checks">A te listád</SectionHeading>
          {ownTasks.length === 0 ? (
            <Empty>Jelenleg nincs rád bízott teendő.</Empty>
          ) : (
            <div className="task-list">
              {ownTasks.map((task) => (
                <div
                  key={task.id}
                  className={task.status === "COMPLETED" ? "task-row is-done" : "task-row"}
                >
                  <div className="task-main">
                    <p className="task-title">{task.title}</p>
                    <p className="task-desc">{task.description}</p>
                    <div className="task-meta">
                      <span>{CATEGORY_LABEL[task.category]}</span>
                      <span>határidő: {formatDate(task.dueDate)}</span>
                      <CriticalityMark level={task.criticality} />
                    </div>
                  </div>
                  <div className="task-side">
                    <TaskBadge status={task.status} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <SectionHeading icon="package">Amit előkészítünk neked</SectionHeading>
          {preparedForYou.length === 0 ? (
            <Empty>Nincs előkészítendő elem.</Empty>
          ) : (
            <div className="stack">
              {preparedForYou.map((task) => (
                <div key={task.id} className="stack-row">
                  <div className="stack-row-head">
                    <span className="stack-row-title">{task.system ?? task.title}</span>
                    <TaskBadge status={task.status} />
                  </div>
                  <p className="stack-row-body">
                    Intézi: {TEAM_LABEL[task.owner]}
                    {task.approver ? ` · jóváhagyja: ${TEAM_LABEL[task.approver]}` : ""} ·
                    határidő: {formatDate(task.dueDate)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <SectionHeading icon="users">Akikkel találkozol</SectionHeading>
          {colleagues.length === 0 ? (
            <Empty>Nincs megjeleníthető kolléga.</Empty>
          ) : (
            <div className="stack">
              {colleagues.map((c) => (
                <div key={c.id} className="stack-row">
                  <div className="stack-row-head">
                    <span className="stack-row-title">{c.name}</span>
                    {c.id === employee.managerId ? (
                      <span className="cell-mono">a vezetőd</span>
                    ) : null}
                  </div>
                  <p className="stack-row-body">{c.roleTitle}</p>
                </div>
              ))}
            </div>
          )}

          <SectionHeading icon="link">Fontos linkek</SectionHeading>
          <div className="chip-row">
            {snapshot.knowledgeDocuments.slice(0, 5).map((doc) => (
              <Link key={doc.id} href={`/kb/${doc.id}`} className="chip">
                <Icon name="file-text" /> {doc.title}
              </Link>
            ))}
          </div>

          <SectionHeading icon="graduation-cap">Képzés</SectionHeading>
          {template ? (
            <div className="chip-row">
              {template.training.map((t) => (
                <span key={t} className="chip">
                  {t}
                </span>
              ))}
            </div>
          ) : (
            <Empty>Nincs hozzárendelt képzés.</Empty>
          )}

          <SectionHeading icon="laptop">Eszközeid</SectionHeading>
          {equipment.length === 0 ? (
            <Empty>Nincs rögzített eszköz.</Empty>
          ) : (
            <div className="chip-row">
              {equipment.map((e) => (
                <span key={e.id} className="chip">
                  {e.item} — {e.status === "ASSIGNED" ? "kiadva" : "előkészítés alatt"}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <SectionHeading icon="message-circle">Kérdezd a céges AI-t</SectionHeading>
      <p
        style={{
          fontSize: 15,
          lineHeight: "24px",
          color: "var(--color-foreground-soft)",
          marginBottom: 18,
        }}
      >
        Az asszisztens a {DEMO_COMPANY.name} jóváhagyott belső anyagaiból válaszol, és minden
        válaszához megmondja, melyik dokumentum melyik szakaszából veszi. Amire nincs fedezete,
        arra azt mondja, hogy nem tudja.
      </p>
      <AssistantPanel />
    </div>
  );
}
