import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SectionHeading } from "@/components/SectionHeading";
import { CriticalityMark, Notice, TableWrap } from "@/components/Status";
import { loadSnapshot } from "@/lib/queries";
import { CATEGORY_LABEL, TEAM_LABEL } from "@/lib/view";

export const metadata: Metadata = { title: "Szerep sablonok" };

export default async function TemplatesPage() {
  const snapshot = await loadSnapshot();

  return (
    <div className="page is-wide">
      <Link href="/hr" className="back-link">
        <Icon name="arrow-left" /> Vissza a HR irányítópultra
      </Link>

      <div className="page-title">
        <div className="page-title-icon">
          <Icon name="layers" />
        </div>
        <h2>Szerep sablonok</h2>
      </div>
      <p className="page-subtitle">
        A sablon nem feladatlista, hanem előírás: a konkrét határidőt a kezdés napjából számolja a
        rendszer, a függőségeket pedig a feladatok között tartja nyilván.
      </p>
      <div className="accent-line" />

      <Notice variant="accent" icon="info" title="Egy sablon, bármelyik kezdési dátumra">
        Ha egy sablonban az áll, hogy a Google Workspace-fiók három nappal a kezdés előtt
        esedékes, akkor az szeptemberi és januári belépőnél is helyes határidőt ad. Nincs kézzel
        beírt dátum, ezért nem tud elavulni.
      </Notice>

      {snapshot.roleTemplates.map((template) => {
        const department = snapshot.departments.find((d) => d.id === template.departmentId);
        const role = snapshot.roles.find((r) => r.id === template.roleId);

        return (
          <section key={template.id} className="template-block" style={{ marginBottom: 8 }}>
            <SectionHeading icon="file-text">{template.name}</SectionHeading>
            <p
              style={{
                fontSize: 15,
                lineHeight: "24px",
                color: "var(--color-foreground-soft)",
                marginBottom: 14,
              }}
            >
              {template.summary}
            </p>

            <div className="chip-row">
              <span className="chip">{department?.name}</span>
              <span className="chip">{template.tasks.length} feladat</span>
              <span className="chip">
                {template.tasks.filter((t) => t.approver).length} jóváhagyás
              </span>
              <span className="chip">{template.equipment.length} eszköz</span>
              <span className="chip">{template.training.length} képzés</span>
            </div>

            <TableWrap>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Feladat</th>
                    <th scope="col">Kategória</th>
                    <th scope="col">Gazda</th>
                    <th scope="col">Jóváhagyó</th>
                    <th scope="col">Határidő</th>
                    <th scope="col">Előfeltétel</th>
                    <th scope="col">Súly</th>
                  </tr>
                </thead>
                <tbody>
                  {template.tasks.map((task) => (
                    <tr key={task.key}>
                      <td className="cell-strong">
                        {task.title}
                        {task.system ? (
                          <>
                            <br />
                            <span className="cell-mono">{task.system}</span>
                          </>
                        ) : null}
                      </td>
                      <td>{CATEGORY_LABEL[task.category]}</td>
                      <td>{TEAM_LABEL[task.owner]}</td>
                      <td>
                        {task.approver ? (
                          TEAM_LABEL[task.approver]
                        ) : (
                          <span style={{ color: "var(--color-foreground-dim)" }}>nem kell</span>
                        )}
                      </td>
                      <td className="cell-mono">
                        {task.dueOffsetDays > 0
                          ? `kezdés − ${task.dueOffsetDays} nap`
                          : task.dueOffsetDays === 0
                            ? "a kezdés napján"
                            : `kezdés + ${Math.abs(task.dueOffsetDays)} nap`}
                      </td>
                      <td className="cell-mono">
                        {task.dependsOn && task.dependsOn.length > 0 ? (
                          task.dependsOn
                            .map(
                              (key) =>
                                template.tasks.find((t) => t.key === key)?.title ?? key,
                            )
                            .join(", ")
                        ) : (
                          <span style={{ color: "var(--color-foreground-dim)" }}>nincs</span>
                        )}
                      </td>
                      <td>
                        <CriticalityMark level={task.criticality} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>

            <div className="split is-even is-tight">
              <div>
                <p className="kpi-label" style={{ marginBottom: 8 }}>
                  Eszközök
                </p>
                <div className="chip-row">
                  {template.equipment.map((item) => (
                    <span key={item} className="chip">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="kpi-label" style={{ marginBottom: 8 }}>
                  Képzés
                </p>
                <div className="chip-row">
                  {template.training.map((item) => (
                    <span key={item} className="chip">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {role && role.aliases.length > 0 ? (
              <p className="field-hint" style={{ marginTop: -8, marginBottom: 24 }}>
                A szerep felismerése ezekre a megnevezésekre is működik:{" "}
                {role.aliases.slice(0, 6).join(", ")}.
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
