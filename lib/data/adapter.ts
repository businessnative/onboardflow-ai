import type {
  AccessRequest,
  Approval,
  AuditLog,
  DataSnapshot,
  Employee,
  Equipment,
  OffboardingRun,
  OnboardingRun,
  OnboardingTask,
  Reminder,
  TaskDependency,
} from "../domain/types";

/**
 * Az adatréteg egyetlen belépési pontja.
 *
 * Minden API-útvonal és szerver-komponens ezen keresztül dolgozik, sosem
 * közvetlen tárolón. Ettől cserélhető a háttér anélkül, hogy a szabálymotorhoz
 * vagy a felülethez hozzá kellene nyúlni.
 *
 * `DATA_BACKEND=demo` (alapértelmezés) — közös, csak olvasható seed + a
 * látogató saját, munkamenet-hatókörű rétege. Ez fut a nyilvános bemutatóban.
 *
 * `DATA_BACKEND=supabase` — a `supabase/migrations/0001_init.sql` séma. Éles
 * használatra való, de a bemutatóhoz NINCS élő projekthez kötve: hitelesítő
 * adat híján leíró hibával áll le, nem csendben.
 *
 * MIÉRT NEM SZABAD MUTÁLHATÓ PILLANATKÉP: ha az írás egy nyers objektum
 * módosítása lenne, minden háttérnek ki kellene találnia, mi változott. Ehelyett
 * a hívó KIMONDJA, mit tesz — ezek a műveletek egy az egyben leképezhetők
 * beszúrásra és frissítésre is.
 */

export type WriteOps = {
  /** Összefésült, olvasásra szánt nézet a döntésekhez. */
  snapshot: DataSnapshot;

  addEmployee(row: Employee): void;
  addRun(row: OnboardingRun): void;
  addTasks(rows: OnboardingTask[]): void;
  addDependencies(rows: TaskDependency[]): void;
  addAccessRequests(rows: AccessRequest[]): void;
  addApproval(row: Approval): void;
  addEquipment(rows: Equipment[]): void;
  addReminders(rows: Reminder[]): void;
  addAudit(row: AuditLog): void;
  addOffboarding(row: OffboardingRun): void;

  patchTask(id: string, patch: Partial<OnboardingTask>): void;
  patchAccessRequest(id: string, patch: Partial<AccessRequest>): void;
  patchRun(id: string, patch: Partial<OnboardingRun>): void;
  patchEquipment(id: string, patch: Partial<Equipment>): void;
  patchOffboarding(id: string, patch: Partial<OffboardingRun>): void;
};

export type AdapterDiagnostics = {
  /**
   * Hány napló-bejegyzés veszett el a süti-korlát miatt (demó háttér). A
   * napló-nézet ezt kiírja — egy kiadott hozzáférés naplóbejegyzés nélkül
   * pontosan azt az állapotot idézné elő, amit a rendszer kizárni hivatott,
   * ezért ez nem maradhat csendben.
   */
  droppedAuditCount: number;
};

export type DataAdapter = {
  readonly name: "demo" | "supabase";
  read(): Promise<DataSnapshot>;
  write<T>(fn: (ops: WriteOps) => Promise<T> | T): Promise<T>;
  /** Tiszta lap. Demóban a látogató saját rétegét üríti. */
  reset(): Promise<void>;
  /** Háttér-specifikus üzemi jelzések. `null`, ha a háttérnek nincs ilyenje. */
  diagnostics(): Promise<AdapterDiagnostics | null>;
};

export async function getAdapter(): Promise<DataAdapter> {
  if (process.env.DATA_BACKEND === "supabase") {
    const { supabaseAdapter } = await import("./supabase-adapter");
    return supabaseAdapter;
  }
  const { demoAdapter } = await import("./demo-adapter");
  return demoAdapter;
}
