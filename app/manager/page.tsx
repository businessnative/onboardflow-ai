import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { RunSummaryCard, RunTable } from "@/components/RunTable";
import { SectionHeading } from "@/components/SectionHeading";
import { Badge, Empty, Kpi, KpiGrid, Notice, TableWrap } from "@/components/Status";
import { computeKpis, loadRuns } from "@/lib/queries";
import { ACCESS_LABEL, accessTone, formatDate } from "@/lib/view";

export const metadata: Metadata = { title: "Vezetői irányítópult" };

/**
 * A vezető nézete. Egyetlen kérdésre válaszol: mi az, ami RAJTAM múlik.
 *
 * A bemutatóban Tóth Eszter marketing vezető szemszögéből nézzük, de a lista a
 * teljes csapatot mutatja — a demóban nincs bejelentkezés, és nem akarjuk azt
 * a látszatot kelteni, hogy van.
 */
const MANAGER_ID = "emp-toth-eszter";

export default async function ManagerPage() {
  const { runs, snapshot, today } = await loadRuns();
  const kpis = computeKpis(runs);

  const mine = runs.filter((r) => r.employee.managerId === MANAGER_ID);
  const others = runs.filter((r) => r.employee.managerId !== MANAGER_ID);
  const manager = snapshot.employees.find((e) => e.id === MANAGER_ID);

  // Jóváhagyásra váró igénylések, ahol a vezető a döntéshozó.
  const pendingApprovals = snapshot.accessRequests
    .filter((r) => r.status === "REQUESTED")
    .map((request) => {
      const task = snapshot.onboardingTasks.find((t) => t.id === request.taskId);
      const run = snapshot.onboardingRuns.find((x) => x.id === request.runId);
      const employee = snapshot.employees.find((e) => e.id === run?.employeeId);
      return { request, task, employee, run };
    })
    .filter((row) => row.task?.approver === "Manager" && row.employee);

  const managerActions = runs.flatMap((r) =>
    r.tasks
      .filter((t) => t.owner === "Manager" && t.status !== "COMPLETED")
      .map((t) => ({ task: t, run: r })),
  );

  return (
    <div className="page is-wide">
      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="users" />
        </div>
        <h2>Vezetői irányítópult</h2>
      </div>
      <p className="page-subtitle">
        {manager?.name} nézete: a saját belépőid készültsége, a rád váró jóváhagyások és a vezetői
        teendők.
      </p>
      <div className="accent-line" />

      <KpiGrid>
        <Kpi label="Saját belépő" value={String(mine.length)} />
        <Kpi
          label="Rád vár jóváhagyás"
          value={String(pendingApprovals.length)}
          tone={pendingApprovals.length > 0 ? "warn" : undefined}
        />
        <Kpi
          label="Vezetői teendő"
          value={String(managerActions.length)}
          note="nyitott, hozzád rendelt feladat"
        />
        <Kpi label="Átlagos készültség" value={`${kpis.averageReadiness}%`} note="teljes cég" />
      </KpiGrid>

      {pendingApprovals.length > 0 ? (
        <Notice variant="warn" title="Jóváhagyás nélkül nem indulhat a kiadás">
          {pendingApprovals.length} hozzáférés-igénylés vár a döntésedre. Amíg nem döntesz, az IT
          nem tudja kiadni őket — a rendszer szándékosan nem lépi át ezt.
        </Notice>
      ) : null}

      <SectionHeading icon="shield-check">Rád váró jóváhagyások</SectionHeading>
      {pendingApprovals.length === 0 ? (
        <Empty>Nincs jóváhagyásra váró igénylés.</Empty>
      ) : (
        <TableWrap>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Munkatárs</th>
                <th scope="col">Rendszer</th>
                <th scope="col">Miért kell jóváhagyás</th>
                <th scope="col">Igényelve</th>
                <th scope="col">Állapot</th>
                <th scope="col" className="cell-actions">
                  Döntés
                </th>
              </tr>
            </thead>
            <tbody>
              {pendingApprovals.map(({ request, task, employee, run }) => (
                <tr key={request.id}>
                  <td className="cell-strong">{employee?.name}</td>
                  <td>{request.system}</td>
                  <td style={{ color: "var(--color-foreground-muted)", maxWidth: 320 }}>
                    {task?.description}
                  </td>
                  <td className="cell-mono">{formatDate(request.requestedAt)}</td>
                  <td>
                    <Badge tone={accessTone(request.status)}>{ACCESS_LABEL[request.status]}</Badge>
                  </td>
                  <td className="cell-actions">
                    <Link href={`/manager/${run?.id}`} className="link-live">
                      <Icon name="arrow-right" /> Megnyitás
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      <SectionHeading icon="user-check">A te belépőid</SectionHeading>
      {mine.length === 0 ? (
        <Empty>Jelenleg nincs hozzád rendelt belépő.</Empty>
      ) : (
        <div className="stack">
          {mine.map((r) => (
            <RunSummaryCard key={r.run.id} run={r} today={today} />
          ))}
        </div>
      )}

      <SectionHeading icon="clipboard-list">Vezetői teendők</SectionHeading>
      {managerActions.length === 0 ? (
        <Empty>Nincs nyitott vezetői feladat.</Empty>
      ) : (
        <TableWrap>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Feladat</th>
                <th scope="col">Kire vonatkozik</th>
                <th scope="col">Határidő</th>
                <th scope="col">Állapot</th>
              </tr>
            </thead>
            <tbody>
              {managerActions.map(({ task, run }) => (
                <tr key={task.id}>
                  <td className="cell-strong">{task.title}</td>
                  <td>
                    <Link href={`/manager/${run.run.id}`}>{run.employee.name}</Link>
                  </td>
                  <td className="cell-mono">{formatDate(task.dueDate)}</td>
                  <td>
                    {task.blockedBy.length > 0 ? (
                      <span style={{ color: "var(--color-warn)" }}>
                        vár erre: {task.blockedBy.join(", ")}
                      </span>
                    ) : (
                      <span style={{ color: "var(--color-foreground-dim)" }}>indítható</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {others.length > 0 ? (
        <>
          <SectionHeading icon="building-2">A cég többi belépője</SectionHeading>
          <RunTable runs={others} today={today} />
        </>
      ) : null}
    </div>
  );
}
