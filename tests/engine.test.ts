import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  canTransitionAccess,
  canTransitionOffboardingStep,
  canTransitionTask,
  checkPrivilegeEscalation,
  deriveStage,
  generateOnboardingPlan,
  hasApproval,
  idPrefixFromRunId,
  recalcRunProgress,
  simulateReminders,
  unmetDependencies,
} from "../lib/domain/engine.js";
import { buildSeed } from "../lib/domain/seed.js";
import { templateById } from "../lib/domain/role-templates.js";
import type { Approval, Employee, OffboardingStep, OnboardingTask } from "../lib/domain/types.js";

/**
 * A szabálymotor egységtesztjei.
 *
 * A hangsúly a BIZTONSÁGI állításokon van: ezek nem stílusbeli elvárások, hanem
 * a rendszer ígéretei. Ha ezek elromlanak, a bemutató azt állítaná magáról,
 * amit nem tud.
 */

const TODAY = "2026-09-01";

const ANNA: Employee = {
  id: "emp-test",
  name: "Teszt Anna",
  personalEmail: "teszt@example.com",
  companyEmail: "anna@novaworks.example",
  roleTitle: "Marketing manager",
  departmentId: "dept-marketing",
  managerId: "emp-toth-eszter",
  startDate: "2026-09-15",
  location: "Budapest",
  employmentType: "full-time",
};

function marketingPlan() {
  const template = templateById("tpl-marketing-manager");
  assert.ok(template, "a marketing sablonnak léteznie kell");
  return generateOnboardingPlan(ANNA, template, "t1", TODAY);
}

const approvalFor = (accessRequestId: string, team: Approval["approverTeam"]): Approval => ({
  id: `appr-${accessRequestId}`,
  accessRequestId,
  approverTeam: team,
  decision: "APPROVED",
  decidedBy: "Teszt Jóváhagyó",
  decidedAt: TODAY,
});

/* ── Terv generálása ─────────────────────────────────────────────────────── */

describe("generateOnboardingPlan", () => {
  it("a határidőket a kezdés napjából számolja", () => {
    const plan = marketingPlan();
    const hrProfile = plan.tasks.find((t) => t.blueprintKey === "hrProfile");
    // A HR profil hét nappal a kezdés ELŐTT esedékes.
    assert.equal(hrProfile?.dueDate, addDays(ANNA.startDate, -7));

    const review = plan.tasks.find((t) => t.blueprintKey === "review30");
    // A harmincnapos visszajelzés a kezdés UTÁN harminc nappal.
    assert.equal(review?.dueDate, addDays(ANNA.startDate, 30));
  });

  it("determinisztikus: ugyanaz a bemenet ugyanazt a tervet adja", () => {
    const a = marketingPlan();
    const b = marketingPlan();
    assert.deepEqual(a.tasks, b.tasks);
    assert.deepEqual(a.accessRequests, b.accessRequests);
  });

  it("minden hozzáférés-igénylés igényelt állapotban indul", () => {
    const plan = marketingPlan();
    assert.ok(plan.accessRequests.length > 0);
    for (const req of plan.accessRequests) {
      assert.equal(req.status, "REQUESTED", `${req.system} nem igényelt állapotban indult`);
    }
  });

  it("az emelt jogosultságot igénylő kéréseket megjelöli", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM");
    // A CRM-et a vezető hagyja jóvá, nem az IT — ez emelt jogosultság.
    assert.equal(crm?.privileged, true);
    const figma = plan.accessRequests.find((r) => r.system === "Figma");
    assert.equal(figma?.privileged, false);
  });

  it("naplóbejegyzést ír a generálásról", () => {
    const plan = marketingPlan();
    assert.equal(plan.auditLogs.length, 1);
    assert.equal(plan.auditLogs[0].entity, "onboarding_runs");
  });
});

/* ── A központi biztonsági ígéret ────────────────────────────────────────── */

describe("hozzáférés jóváhagyás nélkül", () => {
  it("NEM adható ki jóváhagyás nélkül (PROVISIONING)", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    // Előbb el kell jutnia APPROVED állapotba — de jóváhagyás nélkül még az sem elég.
    const forced = { ...crm, status: "APPROVED" as const };
    const result = canTransitionAccess(forced, "PROVISIONING", []);
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "APPROVAL_REQUIRED");
  });

  it("NEM adható ki jóváhagyás nélkül (COMPLETED)", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    const forced = { ...crm, status: "PROVISIONING" as const };
    const result = canTransitionAccess(forced, "COMPLETED", []);
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "APPROVAL_REQUIRED");
  });

  it("jóváhagyással viszont kiadható", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    const approvals = [approvalFor(crm.id, "Manager")];
    const approved = { ...crm, status: "APPROVED" as const };

    const toProvisioning = canTransitionAccess(approved, "PROVISIONING", approvals);
    assert.equal(toProvisioning.ok, true);

    const provisioning = { ...crm, status: "PROVISIONING" as const };
    const toCompleted = canTransitionAccess(provisioning, "COMPLETED", approvals);
    assert.equal(toCompleted.ok, true);
  });

  it("elutasított igénylés újraigényelhető, de a régi jóváhagyás nem él tovább", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    const rejected = { ...crm, status: "REJECTED" as const };

    assert.equal(canTransitionAccess(rejected, "REQUESTED", []).ok, true);

    // Ha maradt volna élő jóváhagyás, azzal nem indulhat újra a kör.
    const stale = canTransitionAccess(rejected, "REQUESTED", [approvalFor(crm.id, "Manager")]);
    assert.equal(stale.ok, false);
  });

  it("a lezárt igénylés nem nyitható újra", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    const done = { ...crm, status: "COMPLETED" as const };
    for (const next of ["REQUESTED", "APPROVED", "PROVISIONING", "REJECTED"] as const) {
      assert.equal(canTransitionAccess(done, next, []).ok, false, `${next} nem lehet megengedett`);
    }
  });
});

describe("jogosultság-emelés", () => {
  it("emelt jogosultsághoz nem elég az IT jóváhagyása", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    // Az IT jóváhagyta, de a CRM-hez a vezető kell.
    const result = checkPrivilegeEscalation(crm, [approvalFor(crm.id, "IT")], "Manager");
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "PRIVILEGE_ESCALATION");
  });

  it("a megfelelő szintű jóváhagyást elfogadja", () => {
    const plan = marketingPlan();
    const crm = plan.accessRequests.find((r) => r.system === "CRM")!;
    const result = checkPrivilegeEscalation(crm, [approvalFor(crm.id, "Manager")], "Manager");
    assert.equal(result.ok, true);
  });

  it("nem emelt jogosultságnál nincs külön feltétel", () => {
    const plan = marketingPlan();
    const figma = plan.accessRequests.find((r) => r.system === "Figma")!;
    assert.equal(checkPrivilegeEscalation(figma, [], "IT").ok, true);
  });
});

/* ── Függőségek ──────────────────────────────────────────────────────────── */

describe("függőségek", () => {
  it("a Slack nem zárható le a Workspace előtt", () => {
    const plan = marketingPlan();
    const slack = plan.tasks.find((t) => t.blueprintKey === "slack")!;

    const result = canTransitionTask(slack, "COMPLETED", {
      allTasks: plan.tasks,
      dependencies: plan.dependencies,
      accessRequests: [],
      approvals: [],
    });
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "DEPENDENCY_UNMET");
  });

  it("megmondja, MIRE vár a feladat", () => {
    const plan = marketingPlan();
    const slack = plan.tasks.find((t) => t.blueprintKey === "slack")!;
    const blocked = unmetDependencies(slack, plan.tasks, plan.dependencies);
    assert.deepEqual(blocked, ["Google Workspace-fiók létrehozása"]);
  });

  it("a lánc teljesítése után átengedi", () => {
    const plan = marketingPlan();
    const complete = (key: string) => {
      const t = plan.tasks.find((x) => x.blueprintKey === key)!;
      t.status = "COMPLETED";
    };
    complete("hrProfile");
    complete("workspace");

    const slack = plan.tasks.find((t) => t.blueprintKey === "slack")!;
    const result = canTransitionTask(slack, "COMPLETED", {
      allTasks: plan.tasks,
      dependencies: plan.dependencies,
      accessRequests: [],
      approvals: [],
    });
    assert.equal(result.ok, true);
  });

  it("a több előfeltételes feladat mindegyikre vár", () => {
    const devTemplate = templateById("tpl-developer")!;
    const plan = generateOnboardingPlan(
      { ...ANNA, roleTitle: "Fejlesztő", departmentId: "dept-dev" },
      devTemplate,
      "t2",
      TODAY,
    );
    const cloud = plan.tasks.find((t) => t.blueprintKey === "cloudEnv")!;
    const blocked = unmetDependencies(cloud, plan.tasks, plan.dependencies);
    // A felhőkörnyezet a GitHubra ÉS a biztonsági képzésre is vár.
    assert.equal(blocked.length, 2);
  });
});

describe("feladat lezárása hozzáféréssel", () => {
  it("nem zárható le, ha a hozzáférés jóváhagyása hiányzik", () => {
    const plan = marketingPlan();
    // Előfeltételek teljesítve, hogy csak a jóváhagyás hiánya maradjon.
    for (const key of ["hrProfile", "workspace"]) {
      plan.tasks.find((t) => t.blueprintKey === key)!.status = "COMPLETED";
    }
    const crmTask = plan.tasks.find((t) => t.blueprintKey === "crm")!;

    const result = canTransitionTask(crmTask, "COMPLETED", {
      allTasks: plan.tasks,
      dependencies: plan.dependencies,
      accessRequests: plan.accessRequests,
      approvals: [],
    });
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "APPROVAL_REQUIRED");
  });

  it("jóváhagyással lezárható", () => {
    const plan = marketingPlan();
    for (const key of ["hrProfile", "workspace"]) {
      plan.tasks.find((t) => t.blueprintKey === key)!.status = "COMPLETED";
    }
    const crmTask = plan.tasks.find((t) => t.blueprintKey === "crm")!;
    const crmReq = plan.accessRequests.find((r) => r.taskId === crmTask.id)!;

    const result = canTransitionTask(crmTask, "COMPLETED", {
      allTasks: plan.tasks,
      dependencies: plan.dependencies,
      accessRequests: plan.accessRequests,
      approvals: [approvalFor(crmReq.id, "Manager")],
    });
    assert.equal(result.ok, true);
  });

  it("a lezárt feladat nem nyitható újra", () => {
    const plan = marketingPlan();
    const task = plan.tasks[0];
    task.status = "COMPLETED";
    const result = canTransitionTask(task, "IN_PROGRESS", {
      allTasks: plan.tasks,
      dependencies: plan.dependencies,
      accessRequests: [],
      approvals: [],
    });
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "INVALID_TRANSITION");
  });
});

/* ── Kilépési lépés ──────────────────────────────────────────────────────── */

/** A hat valódi kilépési lépés minimál-alakja, a seed.ts kulcsaival. */
function offboardingSteps(overrides: Partial<Record<string, OffboardingStep["status"]>> = {}) {
  const base: OffboardingStep[] = [
    { key: "disableAccess", title: "Hozzáférések visszavonása", description: "", owner: "IT", status: "PENDING", criticality: "high" },
    { key: "transferOwnership", title: "Tulajdonjogok átadása", description: "", owner: "Manager", status: "PENDING", criticality: "high" },
    { key: "equipmentReturn", title: "Eszközök visszavétele", description: "", owner: "Facilities", status: "PENDING", criticality: "high" },
    { key: "handover", title: "Feladatátadás", description: "", owner: "Manager", status: "PENDING", criticality: "medium" },
    { key: "credentialRemoval", title: "Kulcsok és jelszavak visszavonása", description: "", owner: "Security", status: "PENDING", criticality: "high" },
    { key: "exitChecklist", title: "Kilépési adminisztráció", description: "", owner: "HR", status: "PENDING", criticality: "medium" },
  ];
  return base.map((s) => (overrides[s.key] ? { ...s, status: overrides[s.key]! } : s));
}

describe("canTransitionOffboardingStep", () => {
  it("hozzáférés-visszavonás NEM zárható le átadás nélkül", () => {
    const steps = offboardingSteps();
    const disableAccess = steps.find((s) => s.key === "disableAccess")!;
    const result = canTransitionOffboardingStep(disableAccess, "COMPLETED", steps);
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "DEPENDENCY_UNMET");
  });

  it("megmondja, MELYIK átadás hiányzik", () => {
    const steps = offboardingSteps({ handover: "COMPLETED" });
    const disableAccess = steps.find((s) => s.key === "disableAccess")!;
    const result = canTransitionOffboardingStep(disableAccess, "COMPLETED", steps);
    assert.equal(result.ok, false);
    assert.deepEqual(
      result.ok === false && result.error.blockedBy,
      ["Tulajdonjogok átadása"],
    );
  });

  it("átadás után lezárható a hozzáférés-visszavonás", () => {
    const steps = offboardingSteps({ transferOwnership: "COMPLETED", handover: "COMPLETED" });
    const disableAccess = steps.find((s) => s.key === "disableAccess")!;
    const result = canTransitionOffboardingStep(disableAccess, "COMPLETED", steps);
    assert.equal(result.ok, true);
  });

  it("a kulcsvisszavonás ugyanígy védett", () => {
    const steps = offboardingSteps();
    const credentialRemoval = steps.find((s) => s.key === "credentialRemoval")!;
    const result = canTransitionOffboardingStep(credentialRemoval, "COMPLETED", steps);
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "DEPENDENCY_UNMET");
  });

  it("a NEM védett lépések előfeltétel nélkül is lezárhatók", () => {
    const steps = offboardingSteps();
    const equipmentReturn = steps.find((s) => s.key === "equipmentReturn")!;
    const result = canTransitionOffboardingStep(equipmentReturn, "COMPLETED", steps);
    assert.equal(result.ok, true);
  });

  it("a lezárt lépés nem nyitható újra", () => {
    const steps = offboardingSteps({ exitChecklist: "COMPLETED" });
    const exitChecklist = steps.find((s) => s.key === "exitChecklist")!;
    const result = canTransitionOffboardingStep(exitChecklist, "PENDING", steps);
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "INVALID_TRANSITION");
  });

  it("érvénytelen célállapotot elutasít", () => {
    const steps = offboardingSteps();
    const equipmentReturn = steps.find((s) => s.key === "equipmentReturn")!;
    // A TypeScript ezt fordításkor kiszűrné — itt azt teszteljük, hogy a
    // motor futásidőben is elutasítja, ha a bemenet mégis becsúszna (pl. egy
    // rosszul validált API-hívásból).
    const result = canTransitionOffboardingStep(
      equipmentReturn,
      "BANANA" as unknown as OffboardingStep["status"],
      steps,
    );
    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.error.code, "INVALID_TRANSITION");
  });
});

/* ── Haladás ─────────────────────────────────────────────────────────────── */

describe("recalcRunProgress", () => {
  it("üres folyamat nulla százalék", () => {
    const plan = marketingPlan();
    const p = recalcRunProgress(plan.run, plan.tasks);
    assert.equal(p.percentReady, 0);
    assert.equal(p.completed, 0);
    assert.equal(p.missing, plan.tasks.length);
  });

  it("minden feladat kész: száz százalék és READY állomás", () => {
    const plan = marketingPlan();
    plan.tasks.forEach((t) => (t.status = "COMPLETED"));
    const p = recalcRunProgress(plan.run, plan.tasks);
    assert.equal(p.percentReady, 100);
    assert.equal(p.criticalMissing.length, 0);
    assert.equal(deriveStage(p), "READY");
  });

  it("a kritikusságot súlyozza", () => {
    const plan = marketingPlan();
    // Két azonos darabszámú, de eltérő súlyú halmaz különböző százalékot ad.
    const lowOnly = plan.tasks.filter((t) => t.criticality === "low").slice(0, 2);
    lowOnly.forEach((t) => (t.status = "COMPLETED"));
    const lowPercent = recalcRunProgress(plan.run, plan.tasks).percentReady;

    plan.tasks.forEach((t) => (t.status = "PENDING"));
    const highOnly = plan.tasks.filter((t) => t.criticality === "high").slice(0, 2);
    highOnly.forEach((t) => (t.status = "COMPLETED"));
    const highPercent = recalcRunProgress(plan.run, plan.tasks).percentReady;

    assert.ok(highPercent > lowPercent, "a magas kritikusságú feladat többet kell nyomjon");
  });

  it("felsorolja a hiányzó kritikus elemeket", () => {
    const plan = marketingPlan();
    plan.tasks.forEach((t) => {
      if (t.criticality !== "high") t.status = "COMPLETED";
    });
    const p = recalcRunProgress(plan.run, plan.tasks);
    assert.ok(p.criticalMissing.includes("CRM-hozzáférés"));
    assert.notEqual(deriveStage(p), "READY");
  });

  it("a blokkolt feladatokat megszámolja", () => {
    const plan = marketingPlan();
    const p = recalcRunProgress(plan.run, plan.tasks, {
      dependencies: plan.dependencies,
      accessRequests: plan.accessRequests,
      approvals: [],
    });
    assert.ok(p.blocked > 0, "függőség és jóváhagyás híján kell legyen blokkolt elem");
  });
});

/* ── Emlékeztetők ────────────────────────────────────────────────────────── */

describe("simulateReminders", () => {
  it("minden emlékeztetőhöz indoklást ad", () => {
    const plan = marketingPlan();
    const progress = recalcRunProgress(plan.run, plan.tasks);
    const fired = simulateReminders(plan.run, ANNA, plan.tasks, plan.reminders, progress);

    assert.equal(fired.length, 3);
    for (const r of fired) {
      assert.ok(r.reason.length > 0, "az indoklás nem lehet üres");
      assert.ok(r.dueOn.length === 10, "a dátumnak ISO formátumúnak kell lennie");
    }
  });

  it("a kezdéshez képest időzít", () => {
    const plan = marketingPlan();
    const progress = recalcRunProgress(plan.run, plan.tasks);
    const fired = simulateReminders(plan.run, ANNA, plan.tasks, plan.reminders, progress);

    const fiveDays = fired.find((r) => r.triggerOffsetDays === 5);
    assert.equal(fiveDays?.dueOn, addDays(ANNA.startDate, -5));
  });

  it("ha minden kész, nem sürget", () => {
    const plan = marketingPlan();
    plan.tasks.forEach((t) => (t.status = "COMPLETED"));
    const progress = recalcRunProgress(plan.run, plan.tasks);
    const fired = simulateReminders(plan.run, ANNA, plan.tasks, plan.reminders, progress);

    const startDay = fired.find((r) => r.triggerOffsetDays === 0);
    assert.match(startDay!.reason, /készen áll/);
  });
});

/* ── A bemutatott cég ────────────────────────────────────────────────────── */

describe("buildSeed", () => {
  it("determinisztikus ugyanarra a napra", () => {
    assert.deepEqual(buildSeed(TODAY), buildSeed(TODAY));
  });

  it("nincs kiadott hozzáférés jóváhagyás nélkül", () => {
    const seed = buildSeed(TODAY);
    const granted = seed.accessRequests.filter(
      (r) => r.status === "COMPLETED" || r.status === "PROVISIONING",
    );
    assert.ok(granted.length > 0, "kell legyen kiadott hozzáférés a bemutatóban");
    for (const req of granted) {
      assert.ok(
        hasApproval(req, seed.approvals),
        `${req.system} (${req.id}) jóváhagyás nélkül van kiadva`,
      );
    }
  });

  it("minden jogosultsági változás naplózva van", () => {
    const seed = buildSeed(TODAY);
    const privileged = seed.auditLogs.filter((l) => l.privileged);
    assert.ok(privileged.length > 0);
    for (const log of privileged) {
      assert.ok(log.who.length > 0, "a naplóban szerepelnie kell, KI döntött");
      assert.ok(log.when.length > 0, "a naplóban szerepelnie kell, MIKOR");
    }
  });

  it("egyetlen lezárt feladat sem sérti a függőségeit", () => {
    const seed = buildSeed(TODAY);
    const completed = seed.onboardingTasks.filter((t) => t.status === "COMPLETED");
    for (const task of completed) {
      const unmet = unmetDependencies(task, seed.onboardingTasks, seed.taskDependencies);
      assert.equal(
        unmet.length,
        0,
        `„${task.title}" lezárva, de ezek nincsenek készen: ${unmet.join(", ")}`,
      );
    }
  });

  it("Kovács Anna folyamatában a CRM a hiányzó kritikus elem", () => {
    const seed = buildSeed(TODAY);
    const anna = seed.employees.find((e) => e.id === "emp-kovacs-anna")!;
    const run = seed.onboardingRuns.find((r) => r.employeeId === anna.id)!;
    const progress = recalcRunProgress(run, seed.onboardingTasks);

    assert.deepEqual(progress.criticalMissing, ["CRM-hozzáférés"]);
    assert.ok(progress.percentReady > 60 && progress.percentReady < 100);
  });

  it("van már készen álló és van épp induló folyamat is", () => {
    const seed = buildSeed(TODAY);
    const percents = seed.onboardingRuns.map((run) =>
      recalcRunProgress(run, seed.onboardingTasks).percentReady,
    );
    assert.ok(Math.max(...percents) === 100, "kell legyen lezárt folyamat");
    assert.ok(Math.min(...percents) < 30, "kell legyen épp induló folyamat");
  });
});

/* ── A demó-adapter kulcs-visszaállítása ─────────────────────────────────── */

describe("idPrefixFromRunId", () => {
  it("levágja a run.id-ból az eredeti idPrefixet", () => {
    assert.equal(idPrefixFromRunId("demo-fb20200d-run"), "demo-fb20200d");
  });

  it("változatlan marad, ha nincs -run végződés", () => {
    assert.equal(idPrefixFromRunId("demo-fb20200d"), "demo-fb20200d");
  });

  it("kör: idPrefix → generálás → run.id → vissza ugyanaz az idPrefix", () => {
    const plan = marketingPlan();
    assert.equal(idPrefixFromRunId(plan.run.id), "t1");
  });

  it("a demó-adapter forgatókönyve: idPrefix → run.id → idPrefix → ÚJRAGENERÁLÁS ugyanazokkal az azonosítókkal", () => {
    // Ez pontosan az a lánc, amit a demo-adapter fut: a recept a run.id-t
    // kapja meg, abból vissza kell fejtenie az idPrefixet, hogy az
    // újragenerált terv AZONOS azonosítókat adjon — különben a feladatra,
    // igénylésre mutató minden hivatkozás elszáll (ez okozott egy valódi
    // 404-et, mielőtt az idPrefixFromRunId létrejött).
    const template = templateById("tpl-developer")!;
    const original = generateOnboardingPlan(ANNA, template, "demo-abc123", TODAY);

    const recoveredPrefix = idPrefixFromRunId(original.run.id);
    const regenerated = generateOnboardingPlan(ANNA, template, recoveredPrefix, TODAY);

    assert.equal(regenerated.run.id, original.run.id);
    assert.deepEqual(
      regenerated.tasks.map((t) => t.id),
      original.tasks.map((t) => t.id),
    );
    assert.deepEqual(
      regenerated.accessRequests.map((r) => r.id),
      original.accessRequests.map((r) => r.id),
    );
  });
});

/* ── Segédek ─────────────────────────────────────────────────────────────── */

describe("dátum-segédek", () => {
  it("hónapfordulón is helyesen számol", () => {
    assert.equal(addDays("2026-01-31", 1), "2026-02-01");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  });

  it("szökőévet kezel", () => {
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  });
});

/* ── Típus-kényszer ──────────────────────────────────────────────────────── */

describe("típusok", () => {
  it("a feladat mezői kitöltöttek", () => {
    const plan = marketingPlan();
    const required: (keyof OnboardingTask)[] = [
      "id",
      "runId",
      "title",
      "description",
      "category",
      "owner",
      "dueDate",
      "status",
      "criticality",
    ];
    for (const task of plan.tasks) {
      for (const field of required) {
        assert.ok(task[field] !== undefined, `${task.title}: hiányzó mező ${String(field)}`);
      }
    }
  });
});
