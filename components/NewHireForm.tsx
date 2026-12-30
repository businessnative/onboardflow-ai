"use client";

import Link from "next/link";
import { useState } from "react";
import { OfButton } from "./OfButton";
import { Icon } from "./Icon";
import { Notice } from "./Status";
import type { RoleAnalysis } from "@/lib/ai/role-analysis";

/**
 * Új munkatárs felvétele.
 *
 * A FOLYAMAT SZÁNDÉKOSAN KÉTLÉPÉSES. Előbb elemzés: a rendszer megmondja,
 * melyik sablon illik a megadott munkakörhöz. Ez javaslat. Csak azután
 * generálódik terv, hogy a felhasználó KIVÁLASZTOTTA és elfogadta a sablont.
 *
 * Ez a kódszintű garancia arra, hogy az AI nem indít el semmit magától. Nem a
 * prompt tiltja, hanem az, hogy a két művelet két külön végpont, és a második
 * csak emberi kattintásra fut.
 */

type Template = { id: string; name: string; departmentName: string };
type Manager = { id: string; name: string; roleTitle: string };

type Result = { runId: string; employeeName: string; taskCount: number; accessRequestCount: number };

export function NewHireForm({
  templates,
  managers,
  defaultStartDate,
}: {
  templates: Template[];
  managers: Manager[];
  defaultStartDate: string;
}) {
  const [form, setForm] = useState({
    name: "",
    personalEmail: "",
    companyEmail: "",
    roleTitle: "",
    startDate: defaultStartDate,
    location: "Budapest",
    employmentType: "full-time",
    managerId: "",
  });

  const [analysis, setAnalysis] = useState<RoleAnalysis | null>(null);
  const [chosenTemplate, setChosenTemplate] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function analyze() {
    if (form.roleTitle.trim().length < 2) {
      setError("Add meg a munkakör megnevezését.");
      return;
    }
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/role-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleTitle: form.roleTitle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Az elemzés nem sikerült.");
        return;
      }
      setAnalysis(data as RoleAnalysis);
      setChosenTemplate((data as RoleAnalysis).match?.templateId ?? "");
    } catch {
      setError("A kérés nem jutott el a szerverhez.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function generate() {
    if (!chosenTemplate) {
      setError("Válaszd ki a sablont, mielőtt generálsz.");
      return;
    }
    setGenerating(true);
    setError(null);

    try {
      const res = await fetch("/api/onboarding/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, templateId: chosenTemplate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "A generálás nem sikerült.");
        return;
      }
      setResult(data as Result);
    } catch {
      setError("A kérés nem jutott el a szerverhez.");
    } finally {
      setGenerating(false);
    }
  }

  const sourceLabel: Record<string, string> = {
    exact: "pontos egyezés",
    alias: "ismert megnevezés",
    heuristic: "kulcsszó-egyezés",
    ai: "nyelvi modell javaslata",
    fallback: "tartalék heurisztika",
  };

  return (
    <>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="name">Név</label>
          <input id="name" value={form.name} onChange={set("name")} placeholder="Kovács Anna" />
        </div>

        <div className="field">
          <label htmlFor="startDate">Kezdés dátuma</label>
          <input id="startDate" type="date" value={form.startDate} onChange={set("startDate")} />
        </div>

        <div className="field">
          <label htmlFor="personalEmail">Személyes e-mail</label>
          <input
            id="personalEmail"
            type="email"
            value={form.personalEmail}
            onChange={set("personalEmail")}
            placeholder="anna@example.com"
          />
          <span className="field-hint">Ide megy az első tájékoztató, még céges cím előtt.</span>
        </div>

        <div className="field">
          <label htmlFor="companyEmail">Céges e-mail</label>
          <input
            id="companyEmail"
            type="email"
            value={form.companyEmail}
            onChange={set("companyEmail")}
            placeholder="anna.kovacs@novaworks.example"
          />
          <span className="field-hint">Üresen hagyható, az IT hozza létre.</span>
        </div>

        <div className="field is-wide">
          <label htmlFor="roleTitle">Munkakör megnevezése</label>
          <input
            id="roleTitle"
            value={form.roleTitle}
            onChange={set("roleTitle")}
            placeholder="Senior Growth Specialist"
          />
          <span className="field-hint">
            Nem kell pontos szerepnevet írnod. A rendszer megkeresi a legközelebbi sablont, de
            elfogadni neked kell.
          </span>
        </div>

        <div className="field">
          <label htmlFor="managerId">Közvetlen vezető</label>
          <select id="managerId" value={form.managerId} onChange={set("managerId")}>
            <option value="">Az osztály vezetője</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} — {m.roleTitle}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="location">Helyszín</label>
          <input id="location" value={form.location} onChange={set("location")} />
        </div>

        <div className="field">
          <label htmlFor="employmentType">Foglalkoztatás</label>
          <select id="employmentType" value={form.employmentType} onChange={set("employmentType")}>
            <option value="full-time">Teljes munkaidő</option>
            <option value="part-time">Részmunkaidő</option>
            <option value="contractor">Vállalkozó</option>
          </select>
        </div>
      </div>

      <div className="form-actions" style={{ marginBottom: 24 }}>
        <OfButton
          dot
          label={analyzing ? "Elemzés fut" : "Szerep elemzése"}
          disabled={analyzing}
          onClick={analyze}
        />
      </div>

      {error ? (
        <Notice variant="danger" title="Nem sikerült">
          {error}
        </Notice>
      ) : null}

      {analysis ? (
        <>
          <h3 className="section-heading">
            <Icon name="sparkles" />
            Javaslat
          </h3>

          {analysis.match ? (
            <Notice variant="accent" icon="info" title="Ez javaslat, nem döntés">
              A rendszer a(z) „{analysis.input}” megnevezésből a(z){" "}
              <strong style={{ display: "inline" }}>{analysis.match.templateName}</strong> sablont
              tartja legközelebbinek ({analysis.match.departmentName} osztály).{" "}
              {analysis.match.reasoning} Forrás: {sourceLabel[analysis.match.source]}, magabiztosság{" "}
              {Math.round(analysis.match.confidence * 100)}%.
              {analysis.usedAi
                ? " A javaslatot nyelvi modell adta — jogosultságot nem oszt, csak sablont ajánl."
                : ""}
            </Notice>
          ) : (
            <Notice variant="warn" title="Nem ismerem fel ezt a munkakört">
              Válassz sablont kézzel az alábbi listából.
            </Notice>
          )}

          <div className="field is-wide" style={{ marginBottom: 20 }}>
            <label htmlFor="templateId">Sablon elfogadása</label>
            <select
              id="templateId"
              value={chosenTemplate}
              onChange={(e) => setChosenTemplate(e.target.value)}
            >
              <option value="">Válassz sablont</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.departmentName}
                </option>
              ))}
            </select>
            <span className="field-hint">
              A terv csak azután készül el, hogy itt megerősítetted a sablont.
            </span>
          </div>

          <div className="form-actions" style={{ marginBottom: 24 }}>
            <OfButton
              dot
              label={generating ? "Generálás fut" : "Onboarding terv generálása"}
              disabled={generating || !chosenTemplate}
              onClick={generate}
            />
          </div>
        </>
      ) : null}

      {result ? (
        <Notice variant="ok" icon="check" title={`${result.employeeName} folyamata elkészült`}>
          {result.taskCount} feladat generálva, {result.accessRequestCount} hozzáférés-igénylés
          előkészítve — mind jóváhagyásra vár, egyik sincs kiadva.{" "}
          <Link href={`/manager/${result.runId}`}>Folyamat megnyitása</Link>
        </Notice>
      ) : null}
    </>
  );
}
