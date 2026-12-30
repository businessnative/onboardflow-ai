import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { Page } from "@/components/Page";
import { RunTable } from "@/components/RunTable";
import { SectionHeading } from "@/components/SectionHeading";
import { Empty, Kpi, KpiGrid, Notice } from "@/components/Status";
import { DEMO_COMPANY } from "@/content/brand";
import { computeKpis, loadRuns } from "@/lib/queries";
import { formatDate, relativeDays } from "@/lib/view";

export const metadata: Metadata = { title: "HR irányítópult" };

export default async function HrPage() {
  const { runs, snapshot, today } = await loadRuns();
  const kpis = computeKpis(runs);

  const upcoming = runs.filter((r) => r.daysToStart >= 0 && r.stage !== "READY");
  const active = runs.filter((r) => r.stage !== "READY");
  const finished = runs.filter((r) => r.stage === "READY");
  const leaving = snapshot.employees.filter((e) => e.exitDate);

  return (
    <div className="page is-wide">
      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="layout-dashboard" />
        </div>
        <h2>HR irányítópult</h2>
      </div>
      <p className="page-subtitle">
        A {DEMO_COMPANY.name} minden futó onboarding folyamata, a közelgő kezdésekkel és a
        kritikus hiányokkal.
      </p>
      <div className="accent-line" />

      <KpiGrid columns={3}>
        <Kpi label="Aktív onboarding" value={String(kpis.activeRuns)} />
        <Kpi label="Átlagos készültség" value={`${kpis.averageReadiness}%`} />
        <Kpi label="Nyitott feladat" value={String(kpis.openTasks)} />
        <Kpi
          label="Kritikus hiány"
          value={String(kpis.criticalMissing)}
          tone={kpis.criticalMissing > 0 ? "danger" : undefined}
        />
        <Kpi
          label="Átfutás készenlétig"
          value={kpis.averageTimeToReady === null ? "—" : `${kpis.averageTimeToReady} nap`}
          note="lezárt folyamatok átlaga"
        />
        <Kpi
          label="Időben zárult"
          value={kpis.onTimeRatio === null ? "—" : `${kpis.onTimeRatio}%`}
          note="kritikus feladatok a kezdésig"
        />
      </KpiGrid>

      {kpis.criticalMissing > 0 ? (
        <Notice variant="danger" title="Van, aki nem tud dolgozni a kezdés napján">
          {kpis.criticalMissing} kritikus elem hiányzik a futó folyamatokból. Ezek nélkül a belépő
          be tud jönni, de nem tud munkához látni.
        </Notice>
      ) : null}

      <SectionHeading icon="calendar-clock">Közelgő kezdések</SectionHeading>
      {upcoming.length === 0 ? (
        <Empty>Nincs közelgő kezdés a nyitott folyamatok között.</Empty>
      ) : (
        <div className="stack">
          {upcoming.map((r) => (
            <div key={r.run.id} className="stack-row">
              <div className="stack-row-head">
                <span className="stack-row-title">
                  <Link href={`/manager/${r.run.id}`}>{r.employee.name}</Link> ·{" "}
                  {r.employee.roleTitle}
                </span>
                <span className="cell-mono">
                  {formatDate(r.employee.startDate)} — {relativeDays(today, r.employee.startDate)}
                </span>
              </div>
              <p className="stack-row-body">
                {r.departmentName} · {r.employee.location} · vezető:{" "}
                {r.manager?.name ?? "nincs kijelölve"} · {r.progress.percentReady}% készültség
                {r.progress.criticalMissing.length > 0
                  ? ` · hiányzik: ${r.progress.criticalMissing.join(", ")}`
                  : ""}
              </p>
            </div>
          ))}
        </div>
      )}

      <SectionHeading icon="list-checks">Minden futó onboarding</SectionHeading>
      {active.length === 0 ? (
        <Empty>Nincs futó folyamat.</Empty>
      ) : (
        <RunTable runs={active} today={today} />
      )}

      {finished.length > 0 ? (
        <>
          <SectionHeading icon="check">Lezárt folyamatok</SectionHeading>
          <RunTable runs={finished} today={today} />
        </>
      ) : null}

      <SectionHeading icon="log-out">Kilépés</SectionHeading>
      {leaving.length === 0 ? (
        <Empty>Nincs folyamatban lévő kilépés.</Empty>
      ) : (
        <div className="stack">
          {leaving.map((e) => {
            const off = snapshot.offboardingRuns.find((o) => o.employeeId === e.id);
            const done = off?.steps.filter((s) => s.status === "COMPLETED").length ?? 0;
            return (
              <div key={e.id} className="stack-row">
                <div className="stack-row-head">
                  <span className="stack-row-title">{e.name}</span>
                  <span className="cell-mono">
                    utolsó nap: {formatDate(e.exitDate as string)} —{" "}
                    {relativeDays(today, e.exitDate as string)}
                  </span>
                </div>
                <p className="stack-row-body">
                  {e.roleTitle} · {done}/{off?.steps.length ?? 0} kilépési lépés kész
                </p>
                <div className="card-links" style={{ marginTop: 10 }}>
                  <Link href="/hr/offboarding" className="link-live">
                    <Icon name="arrow-right" /> Kilépési folyamat
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SectionHeading icon="folder-open">Tovább</SectionHeading>
      <div className="chip-row">
        <Link href="/onboarding/new" className="chip">
          <Icon name="user-plus" /> Új munkatárs felvétele
        </Link>
        <Link href="/hr/templates" className="chip">
          <Icon name="layers" /> Szerep sablonok
        </Link>
        <Link href="/hr/policies" className="chip">
          <Icon name="book-open" /> Szabályzatok
        </Link>
        <Link href="/hr/audit" className="chip">
          <Icon name="scroll-text" /> Napló
        </Link>
      </div>
    </div>
  );
}
