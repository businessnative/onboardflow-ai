import Link from "next/link";
import { Card, CardGrid } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Page } from "@/components/Page";
import { SectionHeading } from "@/components/SectionHeading";
import { Kpi, KpiGrid, Notice } from "@/components/Status";
import { BRAND, DEMO_COMPANY } from "@/content/brand";
import { computeKpis, loadRuns } from "@/lib/queries";
import { RUN_STAGES } from "@/lib/domain/types";
import { STAGE_LABEL } from "@/lib/view";

export default async function OverviewPage() {
  const { runs, snapshot } = await loadRuns();
  const kpis = computeKpis(runs);

  return (
    <Page
      icon="workflow"
      title="AI munkatársi onboarding rendszer"
      subtitle="Összefogja az új munkatárs indulásához szükséges feladatokat, jogosultságokat, eszközöket és tudásanyagot, és időben jelzi, ha valami hiányzik."
    >
      <Notice variant="accent" icon="info" title="Ez egy bemutató">
        A {DEMO_COMPANY.name} kitalált cég, minden név és adat a bemutatóhoz készült.{" "}
        {DEMO_COMPANY.legalNote.split(". ").slice(1).join(". ")} A rendszer valódi szabályokkal
        működik: a jóváhagyás, a függőségek és a naplózás úgy viselkednek, ahogy éles környezetben
        viselkednének.
      </Notice>

      <h3 className="section-heading" style={{ marginTop: 28 }}>
        <Icon name="triangle-alert" />A helyzet, amiből indul
      </h3>
      <p style={{ fontSize: 15, lineHeight: "24px", color: "var(--color-foreground-soft)" }}>
        A munkatárs fel van véve. Aztán az első napon kiderül, hogy nincs laptop, nincs e-mail cím,
        nincs hozzáférés a CRM-hez, és nincs kijelölve, ki fogadja. Az IT azt hiszi, a HR intézi. A
        HR azt hiszi, a vezető. A vezető azt hiszi, hogy ez automatikusan megy. Senki nem hibázott
        külön-külön, mégis elmaradt.
      </p>
      <p
        style={{
          fontSize: 15,
          lineHeight: "24px",
          color: "var(--color-foreground-soft)",
          marginTop: 12,
        }}
      >
        Ez a rendszer nem több kommunikációval oldja meg, hanem azzal, hogy az aláírt ajánlattól a
        készenlétig minden lépésnek van gazdája, határideje és előfeltétele — és ami hiányzik, az
        magától kiabál.
      </p>

      <SectionHeading icon="git-branch">A folyamat</SectionHeading>
      <div className="chip-row">
        {RUN_STAGES.map((stage) => (
          <span key={stage} className="chip">
            {STAGE_LABEL[stage]}
          </span>
        ))}
      </div>

      <SectionHeading icon="chart-column">Ahol a {DEMO_COMPANY.name} most tart</SectionHeading>
      <KpiGrid>
        <Kpi
          label="Aktív onboarding"
          value={String(kpis.activeRuns)}
          note={`${runs.length} folyamat összesen`}
        />
        <Kpi label="Átlagos készültség" value={`${kpis.averageReadiness}%`} />
        <Kpi label="Nyitott feladat" value={String(kpis.openTasks)} />
        <Kpi
          label="Kritikus hiány"
          value={String(kpis.criticalMissing)}
          tone={kpis.criticalMissing > 0 ? "danger" : undefined}
          note={kpis.criticalMissing > 0 ? "Ezek nélkül nem tud dolgozni" : "Nincs elakadás"}
        />
      </KpiGrid>

      <SectionHeading icon="compass">Nézd meg belülről</SectionHeading>
      <CardGrid>
        <Card icon="play-circle" title="Interaktív demó" tag="Kezdd itt">
          <p>
            Válassz egy érkező munkatársat, és nézd végig, ahogy a rendszer felismeri a szerepet,
            sablont választ, feladatokat generál és jóváhagyásokat indít.
          </p>
          <div className="card-links">
            <Link href="/demo" className="link-live">
              <Icon name="arrow-right" /> Onboarding generálása
            </Link>
          </div>
        </Card>

        <Card icon="layout-dashboard" title="HR irányítópult" tag="HR nézet">
          <p>
            Közelgő kezdések, minden futó folyamat, sablonok, szabályzatok és a teljes napló egy
            helyen.
          </p>
          <div className="card-links">
            <Link href="/hr" className="link-live">
              <Icon name="arrow-right" /> Megnyitás
            </Link>
          </div>
        </Card>

        <Card icon="users" title="Vezetői irányítópult" tag="Vezetői nézet">
          <p>
            A saját belépőid készültsége, a kritikus hiányok és a jóváhagyások, amik rád várnak.
          </p>
          <div className="card-links">
            <Link href="/manager" className="link-live">
              <Icon name="arrow-right" /> Megnyitás
            </Link>
          </div>
        </Card>

        <Card icon="compass" title="Munkatársi portál" tag="Belépő nézete">
          <p>
            Amit az új munkatárs lát: a mai teendők, a saját listája, a fontos linkek és egy
            asszisztens, ami a belső szabályzatokból válaszol.
          </p>
          <div className="card-links">
            <Link href="/new-hire" className="link-live">
              <Icon name="arrow-right" /> Megnyitás
            </Link>
          </div>
        </Card>
      </CardGrid>

      <SectionHeading icon="shield">Amit az AI nem tehet meg</SectionHeading>
      <Notice variant="danger" icon="shield" title="Jogosultságot nem ad ki">
        A rendszer felismeri a szerepet, sablont javasol, feladatot generál és igénylést készít elő.
        Hozzáférést azonban nem ad ki: minden kiadás mögött nevesített emberi jóváhagyás áll, ami
        naplózódik. Ez nem prompt-ígéret, hanem a szabálymotorba épített feltétel — a{" "}
        {snapshot.accessRequests.length} igénylés közül egyet sem lehet kiadott állapotba állítani
        jóváhagyás nélkül.
      </Notice>

    </Page>
  );
}
