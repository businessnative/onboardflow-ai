import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardGrid } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Notice } from "@/components/Status";
import { loadSnapshot } from "@/lib/queries";
import { TEAM_LABEL, formatDate } from "@/lib/view";

export const metadata: Metadata = { title: "Szabályzatok" };

export default async function PoliciesPage() {
  const snapshot = await loadSnapshot();

  return (
    <div className="page is-wide">
      <Link href="/hr" className="back-link">
        <Icon name="arrow-left" /> Vissza a HR irányítópultra
      </Link>

      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="book-open" />
        </div>
        <h2>Szabályzatok</h2>
      </div>
      <p className="page-subtitle">
        A jóváhagyott belső tudásbázis. Az asszisztens kizárólag ezekből válaszol, és minden
        válaszához megjelöli, melyik dokumentum melyik része alapján mondja.
      </p>
      <div className="accent-line" />

      <Notice variant="accent" icon="shield" title="Zárt forráskészlet">
        Ami itt nincs benne, arra az asszisztens azt mondja, hogy nem tudja, és a felelőshöz
        irányít. Ez tudatos döntés: egy belső asszisztens, ami kitalálja a szabadságszabályt,
        többet árt, mint amennyit segít.
      </Notice>

      <CardGrid>
        {snapshot.knowledgeDocuments.map((doc) => (
          <Card key={doc.id} icon="file-text" title={doc.title} tag={TEAM_LABEL[doc.owner]}>
            <p>{doc.summary}</p>
            <p className="field-hint" style={{ marginBottom: 10 }}>
              {doc.sections.length} szakasz · frissítve {formatDate(doc.updatedAt)}
            </p>
            <div className="card-links">
              <Link href={`/kb/${doc.id}`} className="link-live">
                <Icon name="arrow-right" /> Megnyitás
              </Link>
            </div>
          </Card>
        ))}
      </CardGrid>
    </div>
  );
}
