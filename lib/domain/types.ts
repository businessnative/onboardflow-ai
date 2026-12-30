/**
 * A rendszer adatmodellje.
 *
 * Minden típus egy-egy táblának felel meg a `supabase/migrations/0001_init.sql`
 * sémában — a demó-adapter sütiben, a Supabase-adapter Postgresben tartja
 * ugyanezeket. A mezőnevek szándékosan követik az oszlopneveket (camelCase-re
 * fordítva), hogy a két réteg között ne legyen néma elcsúszás.
 */

/* ── Felsorolások ────────────────────────────────────────────────────────── */

/** Az onboarding folyamat állomásai, a felvételi ajánlattól a készenlétig. */
export const RUN_STAGES = [
  "SIGNED_OFFER",
  "EMPLOYEE_PROFILE",
  "ROLE_DETECTION",
  "ROLE_TEMPLATE",
  "TASK_GENERATION",
  "APPROVALS",
  "ACCOUNT_REQUESTS",
  "EQUIPMENT",
  "TRAINING",
  "REMINDERS",
  "READY",
] as const;
export type RunStage = (typeof RUN_STAGES)[number];

/** Hozzáférés-igénylés állapota. A COMPLETED-hez jóváhagyás KELL. */
export const ACCESS_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "PROVISIONING",
  "COMPLETED",
  "REJECTED",
] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

export const TASK_STATUSES = ["PENDING", "IN_PROGRESS", "BLOCKED", "COMPLETED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type Criticality = "low" | "medium" | "high";

export type TaskCategory =
  | "HR"
  | "IT"
  | "ACCESS"
  | "EQUIPMENT"
  | "TRAINING"
  | "MANAGER"
  | "FINANCE";

export type EmploymentType = "full-time" | "part-time" | "contractor";

export type EquipmentStatus = "PENDING" | "ORDERED" | "ASSIGNED" | "RETURNED";

/** A feladat gazdája — csapat, nem konkrét személy, hogy a demó stabil legyen. */
export type OwnerTeam = "HR" | "IT" | "Manager" | "Finance" | "Security" | "Facilities";

/* ── Törzsadat ───────────────────────────────────────────────────────────── */

export type Department = {
  id: string;
  name: string;
  /** A jóváhagyásra jogosult vezető azonosítója. */
  headEmployeeId: string;
};

export type Role = {
  id: string;
  departmentId: string;
  title: string;
  /** Alternatív megnevezések a szerep-felismeréshez. */
  aliases: string[];
};

/** Egy feladat sablonja: a konkrét dátumot a generálás számolja a kezdésből. */
export type TaskBlueprint = {
  /** Stabil kulcs a sablonon belül — a függőségek erre hivatkoznak. */
  key: string;
  title: string;
  description: string;
  category: TaskCategory;
  owner: OwnerTeam;
  /** Jóváhagyó csapat. Ha ki van töltve, hozzáférés-igénylés is készül. */
  approver?: OwnerTeam;
  /** Hány nappal a kezdés ELŐTT esedékes. Negatív = kezdés után. */
  dueOffsetDays: number;
  criticality: Criticality;
  /** A rendszer neve, amihez hozzáférés kell (pl. „CRM"). */
  system?: string;
  /** Ugyanennek a sablonnak a `key` értékei, amiknek előbb kell elkészülniük. */
  dependsOn?: string[];
};

export type RoleTemplate = {
  id: string;
  roleId: string;
  departmentId: string;
  name: string;
  summary: string;
  tasks: TaskBlueprint[];
  equipment: string[];
  training: string[];
};

/* ── Munkatárs és folyamat ───────────────────────────────────────────────── */

export type Employee = {
  id: string;
  name: string;
  personalEmail: string;
  companyEmail: string;
  roleTitle: string;
  departmentId: string;
  managerId: string | null;
  startDate: string; // ISO dátum (YYYY-MM-DD)
  location: string;
  employmentType: EmploymentType;
  /** Kilépőknél az utolsó munkanap. */
  exitDate?: string;
};

export type OnboardingRun = {
  id: string;
  employeeId: string;
  templateId: string;
  stage: RunStage;
  createdAt: string;
  /** Akkor töltődik ki, amikor a folyamat READY állapotba ért. */
  readyAt?: string;
  /** Igaz, ha a látogató saját munkamenetében készült. */
  demoGenerated?: boolean;
};

export type OnboardingTask = {
  id: string;
  runId: string;
  /** A sablonbeli `key`, hogy a függőségek generálás után is visszakereshetők. */
  blueprintKey: string;
  title: string;
  description: string;
  category: TaskCategory;
  owner: OwnerTeam;
  approver?: OwnerTeam;
  dueDate: string;
  status: TaskStatus;
  criticality: Criticality;
  system?: string;
  completedAt?: string;
};

export type TaskDependency = {
  taskId: string;
  dependsOnTaskId: string;
};

/* ── Hozzáférés és jóváhagyás ────────────────────────────────────────────── */

export type AccessRequest = {
  id: string;
  taskId: string;
  runId: string;
  system: string;
  requestedBy: string;
  requestedAt: string;
  status: AccessStatus;
  /** Igaz, ha adminisztrátori jogot kérnek — külön jóváhagyást igényel. */
  privileged: boolean;
};

export type Approval = {
  id: string;
  accessRequestId: string;
  approverTeam: OwnerTeam;
  decision: "APPROVED" | "REJECTED";
  decidedBy: string;
  decidedAt: string;
  note?: string;
};

export type Equipment = {
  id: string;
  employeeId: string;
  item: string;
  status: EquipmentStatus;
  serial?: string;
};

/* ── Tudás, emlékeztető, napló ───────────────────────────────────────────── */

export type KnowledgeDocument = {
  id: string;
  title: string;
  /** Rövid összefoglaló a kártyákhoz. */
  summary: string;
  /** Bekezdésekre bontva — az asszisztens ezekre hivatkozik forrásként. */
  sections: { heading: string; body: string }[];
  tags: string[];
  owner: OwnerTeam;
  updatedAt: string;
};

export type Reminder = {
  id: string;
  runId: string;
  /** Hány nappal a kezdés előtt fut. 0 = a kezdés napján. */
  triggerOffsetDays: number;
  message: string;
  audience: OwnerTeam;
  firedAt?: string;
};

export type AuditLog = {
  id: string;
  who: string;
  what: string;
  when: string;
  entity: string;
  entityId: string;
  oldValue?: unknown;
  newValue?: unknown;
  /** Jogosultságot érintő változásnál kötelezően igaz. */
  privileged: boolean;
};

/* ── Kilépés ─────────────────────────────────────────────────────────────── */

export type OffboardingStep = {
  key: string;
  title: string;
  description: string;
  owner: OwnerTeam;
  status: TaskStatus;
  criticality: Criticality;
};

export type OffboardingRun = {
  id: string;
  employeeId: string;
  startedAt: string;
  steps: OffboardingStep[];
};

/* ── Az adatréteg teljes pillanatképe ────────────────────────────────────── */

export type DataSnapshot = {
  departments: Department[];
  roles: Role[];
  roleTemplates: RoleTemplate[];
  employees: Employee[];
  onboardingRuns: OnboardingRun[];
  onboardingTasks: OnboardingTask[];
  taskDependencies: TaskDependency[];
  accessRequests: AccessRequest[];
  approvals: Approval[];
  equipment: Equipment[];
  knowledgeDocuments: KnowledgeDocument[];
  reminders: Reminder[];
  auditLogs: AuditLog[];
  offboardingRuns: OffboardingRun[];
};

/* ── Származtatott nézetek ───────────────────────────────────────────────── */

export type RunProgress = {
  runId: string;
  percentReady: number;
  completed: number;
  total: number;
  missing: number;
  /** A hiányzó, magas kritikusságú feladatok címei. */
  criticalMissing: string[];
  /** Függőség vagy jóváhagyás miatt blokkolt feladatok száma. */
  blocked: number;
};
