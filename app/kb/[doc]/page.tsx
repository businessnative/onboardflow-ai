import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Page } from "@/components/Page";
import { SectionHeading } from "@/components/SectionHeading";
import { KNOWLEDGE_DOCUMENTS } from "@/lib/domain/knowledge";
import { loadSnapshot } from "@/lib/queries";
import { TEAM_LABEL, formatDate } from "@/lib/view";

export function generateStaticParams() {
  return KNOWLEDGE_DOCUMENTS.map((d) => ({ doc: d.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ doc: string }>;
}): Promise<Metadata> {
  const { doc } = await params;
  const found = KNOWLEDGE_DOCUMENTS.find((d) => d.id === doc);
  return { title: found?.title ?? "Dokumentum" };
}

export default async function KnowledgeDocPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const snapshot = await loadSnapshot();
  const document = snapshot.knowledgeDocuments.find((d) => d.id === doc);
  if (!document) notFound();

  return (
    <Page icon="file-text" title={document.title} subtitle={document.summary}>
      <Link href="/hr/policies" className="back-link">
        <Icon name="arrow-left" /> Vissza a szabályzatokhoz
      </Link>

      <div className="chip-row">
        <span className="chip">gazda: {TEAM_LABEL[document.owner]}</span>
        <span className="chip">frissítve {formatDate(document.updatedAt)}</span>
        {document.tags.slice(0, 4).map((t) => (
          <span key={t} className="chip">
            {t}
          </span>
        ))}
      </div>

      {document.sections.map((section) => (
        <section key={section.heading}>
          <SectionHeading icon="chevron-right">{section.heading}</SectionHeading>
          <p style={{ fontSize: 15, lineHeight: "24px", color: "var(--color-foreground-soft)" }}>
            {section.body}
          </p>
        </section>
      ))}

      <p className="field-hint" style={{ marginTop: 28 }}>
        Az asszisztens erre a dokumentumra „{document.title}” néven hivatkozik, és a fenti
        szakaszcímet is megadja, hogy vissza tudd keresni.
      </p>
    </Page>
  );
}
