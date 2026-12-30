import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { OffboardingSteps } from "@/components/OffboardingSteps";
import { SectionHeading } from "@/components/SectionHeading";
import { Empty, Kpi, KpiGrid, Notice, ProgressBar } from "@/components/Status";
import { loadSnapshot } from "@/lib/queries";
import { todayIso } from "@/lib/domain/seed";
import { formatDate, relativeDays } from "@/lib/view";

export const metadata: Metadata = { title: "Kilépés" };

export default async function OffboardingPage() {
  const snapshot = await loadSnapshot();
  const today = todayIso();

  return (
    <div className="page is-wide">
      <Link href="/hr" className="back-link">
        <Icon name="arrow-left" /> Vissza a HR irányítópultra
      </Link>

      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="log-out" />
        </div>
        <h2>Kilépés</h2>
      </div>
      <p className="page-subtitle">
        A belépés tükörképe. Ugyanaz a szerkezet: lépések, felelősök, függőségek és kötelező
        naplózás — csak itt a hozzáférések elvétele a tét.
      </p>
      <div className="accent-line" />

      <Notice variant="warn" title="A sorrend itt is számít">
        A hozzáférések visszavonása és a kulcsok cseréje csak azután zárható le, hogy a
        tulajdonjogok és a folyamatban lévő ügyek át lettek adva. Fordított sorrendben a
        dokumentumok és az ügyfélrekordok gazdátlanul maradnának.
      </Notice>

      {snapshot.offboardingRuns.length === 0 ? (
        <Empty>Nincs folyamatban lévő kilépés.</Empty>
      ) : (
        snapshot.offboardingRuns.map((run) => {
          const employee = snapshot.employees.find((e) => e.id === run.employeeId);
          if (!employee) return null;

          const done = run.steps.filter((s) => s.status === "COMPLETED").length;
          const criticalOpen = run.steps.filter(
            (s) => s.criticality === "high" && s.status !== "COMPLETED",
          );
          const percent = Math.round((done / run.steps.length) * 100);

          return (
            <section key={run.id}>
              <SectionHeading icon="user-minus">{employee.name}</SectionHeading>
              <p
                style={{
                  fontSize: 15,
                  lineHeight: "24px",
                  color: "var(--color-foreground-soft)",
                  marginBottom: 18,
                }}
              >
                {employee.roleTitle} · utolsó munkanap{" "}
                {employee.exitDate ? formatDate(employee.exitDate) : "nincs megadva"}
                {employee.exitDate ? ` (${relativeDays(today, employee.exitDate)})` : ""}
              </p>

              <KpiGrid columns={3}>
                <Kpi label="Kész lépés" value={`${done}/${run.steps.length}`} />
                <Kpi
                  label="Nyitott kritikus"
                  value={String(criticalOpen.length)}
                  tone={criticalOpen.length > 0 ? "warn" : undefined}
                />
                <Kpi label="Folyamat indult" value={formatDate(run.startedAt)} />
              </KpiGrid>

              <div style={{ marginBottom: 24 }}>
                <ProgressBar
                  percent={percent}
                  criticalMissing={criticalOpen.length}
                  label="Kilépési készültség"
                />
              </div>

              <OffboardingSteps employeeId={employee.id} steps={run.steps} />
            </section>
          );
        })
      )}
    </div>
  );
}
