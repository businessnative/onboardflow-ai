import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SectionHeading } from "@/components/SectionHeading";
import { Badge, Empty, Kpi, KpiGrid, Notice, TableWrap } from "@/components/Status";
import { getAdapter } from "@/lib/data/adapter";
import { loadSnapshot } from "@/lib/queries";
import { formatDate } from "@/lib/view";

export const metadata: Metadata = { title: "Napló" };

/** Az érték olvasható alakja a naplótáblában. */
function renderValue(value: unknown): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(", ");
  }
  return String(value);
}

export default async function AuditPage() {
  const snapshot = await loadSnapshot();
  const logs = snapshot.auditLogs;
  const privileged = logs.filter((l) => l.privileged);

  const adapter = await getAdapter();
  const diagnostics = await adapter.diagnostics();
  const dropped = diagnostics?.droppedAuditCount ?? 0;

  return (
    <div className="page is-wide">
      <Link href="/hr" className="back-link">
        <Icon name="arrow-left" /> Vissza a HR irányítópultra
      </Link>

      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="scroll-text" />
        </div>
        <h2>Napló</h2>
      </div>
      <p className="page-subtitle">
        Minden változás rögzítve: ki, mit, mikor, mi volt előtte és mi lett utána.
      </p>
      <div className="accent-line" />

      <Notice variant="accent" icon="shield" title="Jogosultságnál kötelező">
        A hozzáférés-igénylések és a jóváhagyások naplózása nem opcionális: a szabálymotor
        ugyanabban a műveletben írja a bejegyzést, amelyikben az állapotot változtatja. Emiatt nem
        fordulhat elő olyan kiadott hozzáférés, aminek nincs nyoma.
      </Notice>

      {dropped > 0 ? (
        <Notice variant="warn" icon="triangle-alert" title="A bemutató sütije megtelt">
          {dropped} korábbi, NEM jogosultsági naplóbejegyzés nem fért el a látogatói munkamenet
          sütijében, ezért törlődött. A jogosultsági bejegyzések (jóváhagyás, hozzáférés-kiadás)
          ettől nem érintettek — azok elsőként sosem esnek ki. Éles adatbázis-háttéren
          (Supabase-adapter) ez a korlát nem áll fenn.
        </Notice>
      ) : null}

      <KpiGrid columns={3}>
        <Kpi label="Bejegyzés" value={String(logs.length)} />
        <Kpi
          label="Jogosultsági"
          value={String(privileged.length)}
          note="hozzáférés vagy jóváhagyás"
        />
        <Kpi
          label="Érintett rendszer"
          value={String(new Set(snapshot.accessRequests.map((r) => r.system)).size)}
        />
      </KpiGrid>

      <SectionHeading icon="list">Teljes napló</SectionHeading>
      {logs.length === 0 ? (
        <Empty>Nincs naplóbejegyzés.</Empty>
      ) : (
        <TableWrap>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Mikor</th>
                <th scope="col">Ki</th>
                <th scope="col">Mit</th>
                <th scope="col">Előtte</th>
                <th scope="col">Utána</th>
                <th scope="col">Típus</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="cell-mono">{formatDate(log.when)}</td>
                  <td className="cell-strong">{log.who}</td>
                  <td>
                    {log.what}
                    <br />
                    <span className="cell-mono">{log.entity}</span>
                  </td>
                  <td className="cell-mono">{renderValue(log.oldValue)}</td>
                  <td className="cell-mono">{renderValue(log.newValue)}</td>
                  <td>
                    {log.privileged ? (
                      <Badge tone="status-warn">Jogosultsági</Badge>
                    ) : (
                      <Badge tone="status-neutral">Folyamat</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}
