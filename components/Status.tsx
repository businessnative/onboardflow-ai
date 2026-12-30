import type { ReactNode } from "react";
import { Icon } from "./Icon";
import type { AccessStatus, Criticality, TaskStatus } from "@/lib/domain/types";
import {
  ACCESS_LABEL,
  CRITICALITY_LABEL,
  TASK_LABEL,
  accessTone,
  progressTone,
  taskTone,
} from "@/lib/view";

/** Általános állapot-pirula. */
export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`project-status ${tone}`}>{children}</span>;
}

export function AccessBadge({ status }: { status: AccessStatus }) {
  return <Badge tone={accessTone(status)}>{ACCESS_LABEL[status]}</Badge>;
}

export function TaskBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={taskTone(status)}>{TASK_LABEL[status]}</Badge>;
}

export function CriticalityMark({ level }: { level: Criticality }) {
  return <span className={`crit crit-${level}`}>{CRITICALITY_LABEL[level]}</span>;
}

/**
 * Haladás-sáv. A `criticalMissing` nem dísz: ha van hiányzó kritikus elem, a
 * sáv színe figyelmeztet, akkor is, ha a százalék magas.
 */
export function ProgressBar({
  percent,
  criticalMissing = 0,
  label,
  note,
  small = false,
}: {
  percent: number;
  criticalMissing?: number;
  label?: string;
  note?: string;
  small?: boolean;
}) {
  const tone = progressTone(percent, criticalMissing);
  return (
    <div className={small ? "progress progress-sm" : "progress"}>
      {label || note ? (
        <div className="progress-head">
          <span>{label}</span>
          <span className="progress-percent">{note ?? `${percent}%`}</span>
        </div>
      ) : null}
      <div
        className={`progress-track ${tone}`}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Készültség"}
      >
        <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      </div>
    </div>
  );
}

export function Kpi({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "warn" | "danger";
}) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className={tone ? `kpi-value is-${tone}` : "kpi-value"}>{value}</span>
      {note ? <span className="kpi-note">{note}</span> : null}
    </div>
  );
}

/**
 * Csempesor. Alapban annyi hasáb, amennyi kifér — `columns={3}` viszont fix
 * hármas rácsot kér. Hat csempénél erre szükség van: az auto-fit 1440px-en öt
 * hasábot rak ki, és a hatodik egyedül marad egy fél sorban.
 */
export function KpiGrid({ children, columns }: { children: ReactNode; columns?: 3 }) {
  return <div className={columns === 3 ? "kpi-grid is-3" : "kpi-grid"}>{children}</div>;
}

export function Notice({
  variant = "warn",
  icon,
  title,
  children,
}: {
  variant?: "warn" | "danger" | "ok" | "accent";
  icon?: string;
  title?: string;
  children: ReactNode;
}) {
  const fallback =
    variant === "danger"
      ? "octagon-alert"
      : variant === "ok"
        ? "check"
        : variant === "accent"
          ? "info"
          : "triangle-alert";
  return (
    <div className={`notice is-${variant}`}>
      <Icon name={icon ?? fallback} />
      <div>
        {title ? <strong>{title}</strong> : null}
        {children}
      </div>
    </div>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="table-wrap">{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
