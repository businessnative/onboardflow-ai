import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { OnboardingSequencer, type Scenario } from "@/components/OnboardingSequencer";
import { Page } from "@/components/Page";
import { SectionHeading } from "@/components/SectionHeading";
import { Notice } from "@/components/Status";
import { DEMO_COMPANY } from "@/content/brand";

export const metadata: Metadata = { title: "Interaktív demó" };

const SCENARIOS: Scenario[] = [
  {
    id: "marketing",
    label: "Marketing manager érkezik",
    icon: "megaphone",
    name: "Demó Marketinges",
    roleTitle: "Marketing manager",
    templateId: "tpl-marketing-manager",
    note: "Hirdetési fiókok és CRM. A költést érintő hozzáférések vezetői jóváhagyáshoz kötöttek.",
  },
  {
    id: "sales",
    label: "Értékesítési manager érkezik",
    icon: "handshake",
    name: "Demó Értékesítő",
    roleTitle: "Értékesítési manager",
    templateId: "tpl-sales-manager",
    note: "Teljes ügyféladat és hívásrögzítés. Mindkettő személyes adatot érint.",
  },
  {
    id: "developer",
    label: "Fejlesztő érkezik",
    icon: "code-2",
    name: "Demó Fejlesztő",
    roleTitle: "Fejlesztő",
    templateId: "tpl-developer",
    note: "Kódbázis és felhőkörnyezet. Az emelt jogosultság biztonsági jóváhagyást igényel.",
  },
];

export default function DemoPage() {
  return (
    <Page
      icon="play-circle"
      title="Nézd meg egy új munkatárs onboardingját"
      subtitle="Válassz egy érkező munkatársat, és a rendszer valóban legenerálja a tervet. Amit a lépéssor mutat, az tényleg elkészült."
    >
      <Notice variant="accent" icon="info" title="Ez a te saját példányod">
        A generált folyamat csak a te böngésződhöz tartozik, a {DEMO_COMPANY.name} közös adatait nem
        írja felül. Bátran kattints szét — más látogató nem látja, és bármikor tiszta lapot kaphatsz.
      </Notice>

      <OnboardingSequencer scenarios={SCENARIOS} />

      <SectionHeading icon="git-branch">Mi történik a háttérben</SectionHeading>
      <ol
        style={{
          fontSize: 15,
          lineHeight: "26px",
          color: "var(--color-foreground-soft)",
          paddingLeft: 20,
          marginBottom: 24,
        }}
      >
        <li>A szerep megnevezéséből kiválasztódik a hozzá tartozó sablon.</li>
        <li>
          A sablon előírásaiból konkrét feladatok lesznek, a határidő a kezdés napjából számolva.
        </li>
        <li>Minden feladat gazdát kap: HR, IT, vezető, biztonság vagy pénzügy.</li>
        <li>
          Ahol rendszerhez kell hozzáférés, ott igénylés készül — igényelt állapotban, jóváhagyás
          nélkül.
        </li>
        <li>A függőségek összekötik a feladatokat: ami előfeltételre vár, az nem indítható.</li>
        <li>Az emlékeztetők a kezdéshez képest időzítődnek, indoklással.</li>
      </ol>

      <SectionHeading icon="shield">Próbáld ki a korlátot</SectionHeading>
      <p style={{ fontSize: 15, lineHeight: "24px", color: "var(--color-foreground-soft)" }}>
        A generált folyamatban keress egy hozzáféréshez kötött feladatot, és nyomd meg a Lezárás
        gombot jóváhagyás nélkül. A szerver elutasítja, és megmondja, mi hiányzik. Ugyanez történik
        akkor is, ha valaki közvetlenül hívja az API-t — a szabály a szabálymotorban él, nem a
        gombban.
      </p>

      <div className="chip-row" style={{ marginTop: 18 }}>
        <Link href="/hr" className="chip">
          <Icon name="layout-dashboard" /> HR irányítópult
        </Link>
        <Link href="/manager" className="chip">
          <Icon name="users" /> Vezetői irányítópult
        </Link>
        <Link href="/new-hire" className="chip">
          <Icon name="compass" /> Munkatársi portál
        </Link>
      </div>
    </Page>
  );
}
