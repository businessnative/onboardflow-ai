"use client";

import { useState } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";
import type { FiredReminder } from "@/lib/domain/engine";
import { TEAM_LABEL, formatDate, relativeDays } from "@/lib/view";

/**
 * Emlékeztető-szimuláció.
 *
 * Fejlesztői eszköz: megmutatja, mi szólalna meg és MIKOR, anélkül hogy meg
 * kellene várni a dátumot. Az indoklás a lényeg — egy emlékeztető, ami nem
 * mondja meg, mi hiányzik, csak zaj.
 */
export function ReminderPanel({
  runId,
  reminders,
  today,
}: {
  runId: string;
  reminders: FiredReminder[];
  today: string;
}) {
  const [simulated, setSimulated] = useState(false);

  const visible = simulated ? reminders : reminders.filter((r) => r.dueOn <= today);

  return (
    <>
      <div className="form-actions" style={{ marginBottom: 14 }}>
        <OfButton
          small
          variant={simulated ? "secondary" : "primary"}
          dot={!simulated}
          label={simulated ? "Csak a lefutottak" : "Szimuláció futtatása"}
          aria-pressed={simulated}
          onClick={() => setSimulated((v) => !v)}
        />
      </div>

      {visible.length === 0 ? (
        <p className="empty">Ehhez a folyamathoz még nem futott le emlékeztető.</p>
      ) : (
        <div className="stack">
          {visible.map((r) => {
            const fired = r.dueOn <= today;
            return (
              <div key={`${runId}-${r.id}`} className="stack-row">
                <div className="stack-row-head">
                  <span className="stack-row-title">
                    {r.triggerOffsetDays === 0
                      ? "A kezdés napján"
                      : `${r.triggerOffsetDays} nappal a kezdés előtt`}
                  </span>
                  <span className="cell-mono">
                    {formatDate(r.dueOn)} · {relativeDays(today, r.dueOn)}
                  </span>
                </div>
                <p className="stack-row-body" style={{ marginBottom: 6 }}>
                  {r.message}
                </p>
                <p
                  className="stack-row-body"
                  style={{ color: fired ? "var(--color-warn)" : "var(--color-foreground-dim)" }}
                >
                  <Icon
                    name={fired ? "bell-ring" : "clock"}
                    style={{
                      width: 12,
                      height: 12,
                      display: "inline",
                      verticalAlign: "-1px",
                      marginRight: 6,
                    }}
                  />
                  {r.reason}
                </p>
                <div className="task-meta" style={{ marginTop: 8 }}>
                  <span>címzett: {TEAM_LABEL[r.audience]}</span>
                  <span>{fired ? "lefutott" : "még nem futott le"}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
