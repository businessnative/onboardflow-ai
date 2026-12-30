import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { NewHireForm } from "@/components/NewHireForm";
import { Page } from "@/components/Page";
import { Notice } from "@/components/Status";
import { addDays } from "@/lib/domain/engine";
import { todayIso } from "@/lib/domain/seed";
import { loadSnapshot } from "@/lib/queries";

export const metadata: Metadata = { title: "Új munkatárs felvétele" };

export default async function NewHirePage() {
  const snapshot = await loadSnapshot();

  const templates = snapshot.roleTemplates.map((t) => ({
    id: t.id,
    name: t.name,
    departmentName:
      snapshot.departments.find((d) => d.id === t.departmentId)?.name ?? "Ismeretlen",
  }));

  // Vezetőnek azok jönnek szóba, akik osztályt visznek.
  const headIds = new Set(snapshot.departments.map((d) => d.headEmployeeId));
  const managers = snapshot.employees
    .filter((e) => headIds.has(e.id))
    .map((e) => ({ id: e.id, name: e.name, roleTitle: e.roleTitle }));

  return (
    <Page
      icon="user-plus"
      title="Új munkatárs felvétele"
      subtitle="Az aláírt ajánlat után innen indul a folyamat. Az adatokból a rendszer teljes onboarding tervet készít, felelősökkel és határidőkkel."
    >
      <Notice variant="accent" icon="shield" title="Két lépés, szándékosan">
        Előbb elemzés, utána generálás. A rendszer javaslatot ad arra, melyik sablon illik a
        munkakörhöz, de tervet csak akkor készít, ha a sablont megerősítetted. Így nem fordulhat
        elő, hogy egy félreértett munkakör-megnevezésből magától elindul egy jogosultság-igénylési
        lánc.
      </Notice>

      <NewHireForm
        templates={templates}
        managers={managers}
        defaultStartDate={addDays(todayIso(), 21)}
      />

      <div className="chip-row" style={{ marginTop: 28 }}>
        <Link href="/hr/templates" className="chip">
          <Icon name="layers" /> Mit tartalmaznak a sablonok
        </Link>
        <Link href="/hr" className="chip">
          <Icon name="layout-dashboard" /> HR irányítópult
        </Link>
      </div>
    </Page>
  );
}
