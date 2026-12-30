import Link from "next/link";
import { Icon } from "./Icon";
import { Badge, ProgressBar, TableWrap } from "./Status";
import type { RunView } from "@/lib/queries";
import { STAGE_LABEL, formatDate, relativeDays } from "@/lib/view";

/**
 * A belépők listája. A HR és a vezetői nézet ugyanezt a táblázatot használja,
 * hogy ne mutathassanak eltérő számot ugyanarról a folyamatról.
 */
export function RunTable({
  runs,
  today,
  showDepartment = true,
}: {
  runs: RunView[];
  today: string;
  showDepartment?: boolean;
}) {
  return (
    <TableWrap>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Munkatárs</th>
            <th scope="col">Szerep</th>
            {showDepartment ? <th scope="col">Osztály</th> : null}
            <th scope="col">Kezdés</th>
            <th scope="col">Készültség</th>
            <th scope="col">Kritikus hiány</th>
            <th scope="col">Állapot</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.run.id}>
              <td className="cell-strong">
                <Link href={`/manager/${r.run.id}`}>{r.employee.name}</Link>
              </td>
              <td>{r.employee.roleTitle}</td>
              {showDepartment ? <td>{r.departmentName}</td> : null}
              <td className="cell-mono">
                {formatDate(r.employee.startDate)}
                <br />
                <span style={{ color: "var(--color-foreground-dim)" }}>
                  {relativeDays(today, r.employee.startDate)}
                </span>
              </td>
              <td style={{ minWidth: 148 }}>
                <ProgressBar
                  percent={r.progress.percentReady}
                  criticalMissing={r.progress.criticalMissing.length}
                  label={`${r.progress.completed}/${r.progress.total} kész`}
                  small
                />
              </td>
              <td>
                {r.progress.criticalMissing.length === 0 ? (
                  <span style={{ color: "var(--color-foreground-dim)" }}>nincs</span>
                ) : (
                  <span style={{ color: "var(--color-danger)" }}>
                    {r.progress.criticalMissing[0]}
                    {r.progress.criticalMissing.length > 1
                      ? ` és még ${r.progress.criticalMissing.length - 1}`
                      : ""}
                  </span>
                )}
              </td>
              <td>
                <Badge tone={r.stage === "READY" ? "status-ok" : "status-warn"}>
                  {STAGE_LABEL[r.stage]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/** Egy belépő kompakt kártyája — a vezetői nézet felső sávjához. */
export function RunSummaryCard({ run, today }: { run: RunView; today: string }) {
  return (
    <div className="stack-row">
      <div className="stack-row-head">
        <span className="stack-row-title">
          <Link href={`/manager/${run.run.id}`}>{run.employee.name}</Link>
        </span>
        <span className="cell-mono">{relativeDays(today, run.employee.startDate)} kezd</span>
      </div>
      <p className="stack-row-body" style={{ marginBottom: 10 }}>
        {run.employee.roleTitle} · {run.departmentName}
      </p>
      <ProgressBar
        percent={run.progress.percentReady}
        criticalMissing={run.progress.criticalMissing.length}
        label={`${run.progress.completed}/${run.progress.total} feladat kész`}
        small
      />
      {run.progress.criticalMissing.length > 0 ? (
        <p className="task-blocked-note">
          <Icon name="triangle-alert" />
          Hiányzik: {run.progress.criticalMissing.join(", ")}
        </p>
      ) : null}
    </div>
  );
}
