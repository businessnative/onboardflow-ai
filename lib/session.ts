import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  ACCESS_STATUSES,
  TASK_STATUSES,
  type AccessStatus,
  type Employee,
  type EmploymentType,
  type OwnerTeam,
  type TaskStatus,
} from "./domain/types";

/**
 * Munkamenet-hatókörű demó-állapot — a látogató SAJÁT sütijében, nem a
 * szerver memóriájában.
 *
 * 🔴 EZ NEM AZ ELSŐ VÁLTOZAT VOLT. Az eredeti megoldás egy modulszintű
 * `Map<sessionId, overlay>`-t tartott a szerver memóriájában. Élő teszt közben kiderült
 * a hiba: a Next.js minden `route.ts`-t és minden lap-komponenst KÜLÖN
 * csomagba fordít, és ez a modulszintű Map ezért NEM ugyanaz a példány az
 * `/api/onboarding/generate` route-ban és a `/manager/[runId]` lap
 * szerver-komponensében — még ugyanabban a Node-folyamatban, `next start`
 * alatt is. Az egyik route-ban írt adat a másikból láthatatlan volt. Vercelen
 * ez még súlyosabb lenne: két kérés akár két külön példányon fut le, amik
 * között semmilyen memória nem oszlik meg.
 *
 * A MEGOLDÁS: az állapot maga a süti. Nincs szerver-oldali tároló, amit
 * szinkronban kellene tartani — minden kérés önmagában hordozza, amit tud.
 *
 * Két rész:
 *   - `recipes` — a látogató által generált onboarding-tervek BEMENETE
 *     (munkatárs + sablon + generálás időpontja). Ebből a terv maga
 *     (feladatok, függőségek, igénylések) DETERMINISZTIKUSAN visszaállítható
 *     a szabálymotorral (lásd `generateOnboardingPlan` és a rá épülő teszt:
 *     „determinisztikus: ugyanaz a bemenet ugyanazt a tervet adja”) — ezért
 *     nem kell magát a tervet tárolni, csak a receptjét. Ez a méret nagy
 *     részét megspórolja.
 *   - `patches` — amit a látogató KATTINTÁSSAL változtatott (jóváhagyás,
 *     feladat lezárása, kilépési lépés). Ezek nem vezethetők le semmiből,
 *     ezért tényleg tárolni kell őket, de kattintásonként csak néhány tíz
 *     bájtot.
 *
 * 🔒 ALÁÍRÁS. A süti tartalma HMAC-aláírt.
 * Enélkül a látogató a böngésző devtoolsából tetszőleges `approval`/`audit`
 * patch-et tudna beírni — pl. egy kitalált „Security jóváhagyta” sort —, és a
 * szabálymotor ezt a SAJÁT igazi jóváhagyásaként fogadná el, mert a motor a
 * `hasApproval()`-t az `approvals` tömbön futtatja, azt pedig innen tölti fel
 * a demo-adapter. Ez nem más látogatót érint (a pillanatkép mindig a saját
 * sütiből + a közös, csak olvasható seedből épül), de aláásná a rendszer
 * legfontosabb állítását: hogy jogosultság csak valódi jóváhagyással adható
 * ki. Az aláírás ezt zárja le — hamisított aláírású vagy hibás alakú sütit a
 * `decode` eldob, tiszta lapként kezeli.
 */

const COOKIE = "onboardflow-demo";
/** Biztonsági ráhagyás a böngészők ~4096 bájtos süti-korlátjával szemben. */
const MAX_BYTES = 3600;

/**
 * Ha a `DEMO_COOKIE_SECRET` nincs beállítva (pl. helyi fejlesztésnél), egy
 * folyamatonként generált véletlen kulcs lép a helyébe — ez helyi teszthez
 * elég (a folyamat nem indul újra kérések között). ÉLESBEN, több
 * szerverpéldányon a `DEMO_COOKIE_SECRET` KÖTELEZŐ Vercel env változó,
 * különben minden hidegindítás más kulcsot generál, és az egyik példányon
 * aláírt süti a másikon érvénytelennek látszik — a hatás ártalmatlan (az
 * adapter tiszta lapként kezeli), de a demó látszólag „elfelejt”.
 */
const SECRET = process.env.DEMO_COOKIE_SECRET ?? randomBytes(32).toString("hex");

if (!process.env.DEMO_COOKIE_SECRET && process.env.NODE_ENV === "production") {
  console.warn(
    "[onboardflow] DEMO_COOKIE_SECRET nincs beállítva. A demó-süti aláírása " +
      "példányonként újragenerálódik — állítsd be Vercel env változóként, " +
      "mielőtt a demó több példányon fut éles forgalommal.",
  );
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

/** Állandó idejű összehasonlítás — ne szivárogtassunk időzítési infót az aláírásról. */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export type Recipe = {
  /**
   * A `generateOnboardingPlan` id-előtagja — NEM a `run.id` (ami maga
   * `${idPrefix}-run`). Ha itt a teljes run-id kerülne tárolásra, az
   * újragenerálás `${runId}-run`-t adna, és minden levezetett azonosító
   * (feladat, igénylés, emlékeztető) eltérne az eredetitől — pontosan ez
   * okozott egy valódi 404-et élő teszten, mielőtt itt kijavítottuk.
   */
  idPrefix: string;
  employee: Employee;
  templateId: string;
  /** A generálás „ma”-ja — a determinisztikus újraépítéshez kell, nem a mai nap. */
  generatedAt: string;
};

export type Patch =
  | {
      t: "approval";
      id: string;
      accessRequestId: string;
      approverTeam: OwnerTeam;
      decision: "APPROVED" | "REJECTED";
      decidedBy: string;
      decidedAt: string;
      note?: string;
    }
  | { t: "task"; taskId: string; status: TaskStatus; completedAt?: string }
  | { t: "access"; accessRequestId: string; status: AccessStatus }
  | { t: "offboard"; employeeId: string; stepKey: string; status: TaskStatus }
  /** Egyedi napló-bejegyzés olyan tényekhez, amik nem a fenti alakok egyike. */
  | {
      t: "audit";
      id: string;
      who: string;
      what: string;
      when: string;
      entity: string;
      entityId: string;
      oldValue?: unknown;
      newValue?: unknown;
      privileged: boolean;
    };

export type DemoState = {
  recipes: Recipe[];
  patches: Patch[];
  /**
   * Hány napló-bejegyzés veszett el eddig a süti-korlát miatt. A napló-nézet
   * ezt kiírja, hogy a csonkolás LÁTHATÓ legyen, ne csendes:
   * egy kiadott hozzáférés naplóbejegyzés nélkül
   * pontosan azt az állapotot idézné elő, amit a rendszer kizárni hivatott.
   */
  droppedAuditCount: number;
};

function emptyState(): DemoState {
  return { recipes: [], patches: [], droppedAuditCount: 0 };
}

const OWNER_TEAMS = new Set<OwnerTeam>(["HR", "IT", "Manager", "Finance", "Security", "Facilities"]);
const EMPLOYMENT_TYPES = new Set<EmploymentType>(["full-time", "part-time", "contractor"]);
const ACCESS_STATUS_SET = new Set<AccessStatus>(ACCESS_STATUSES);
const TASK_STATUS_SET = new Set<TaskStatus>(TASK_STATUSES);

const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 2000;
const isOptStr = (v: unknown): v is string | undefined => v === undefined || isStr(v);
/**
 * Kötelező string mező, ami a valóságban LEHET üres — pl. az `Employee`
 * `personalEmail`/`companyEmail` mezője a típusban nem opcionális, de az
 * onboarding-űrlap üresen hagyva `""`-t ír bele. Az `isStr` ezt tévesen
 * elutasította volna: egy teljesen szabályos, aláírt sütit is eldobott, ha a
 * látogató nem adott meg e-mail címet — ezt fogta meg az élő ellenőrzés.
 */
const isAnyStr = (v: unknown): v is string => typeof v === "string" && v.length < 2000;

/**
 * Munkatárs-alak ellenőrzése. Nem a teljes `Employee` sémát validáljuk
 * mezőnként szigorúan tipizálva — elég, hogy minden kötelező mező a helyes
 * ALAPTÍPUS (string/enum), hogy a beolvasott adat biztonságosan kerülhessen
 * JSX-be és a szabálymotorba.
 */
function isEmployee(v: unknown): v is Employee {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return (
    isStr(e.id) &&
    isStr(e.name) &&
    isAnyStr(e.personalEmail) &&
    isAnyStr(e.companyEmail) &&
    isStr(e.roleTitle) &&
    isStr(e.departmentId) &&
    (e.managerId === null || isStr(e.managerId)) &&
    isStr(e.startDate) &&
    isStr(e.location) &&
    typeof e.employmentType === "string" &&
    EMPLOYMENT_TYPES.has(e.employmentType as EmploymentType) &&
    isOptStr(e.exitDate)
  );
}

function isRecipe(v: unknown): v is Recipe {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return isStr(r.idPrefix) && isStr(r.templateId) && isStr(r.generatedAt) && isEmployee(r.employee);
}

/** Minden patch-alak szigorú ellenőrzése — a `t` dönt, utána a mezők. */
function isPatch(v: unknown): v is Patch {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;

  switch (p.t) {
    case "approval":
      return (
        isStr(p.id) &&
        isStr(p.accessRequestId) &&
        typeof p.approverTeam === "string" &&
        OWNER_TEAMS.has(p.approverTeam as OwnerTeam) &&
        (p.decision === "APPROVED" || p.decision === "REJECTED") &&
        isStr(p.decidedBy) &&
        isStr(p.decidedAt) &&
        isOptStr(p.note)
      );
    case "task":
      return (
        isStr(p.taskId) &&
        typeof p.status === "string" &&
        TASK_STATUS_SET.has(p.status as TaskStatus) &&
        isOptStr(p.completedAt)
      );
    case "access":
      return (
        isStr(p.accessRequestId) &&
        typeof p.status === "string" &&
        ACCESS_STATUS_SET.has(p.status as AccessStatus)
      );
    case "offboard":
      return (
        isStr(p.employeeId) &&
        isStr(p.stepKey) &&
        typeof p.status === "string" &&
        TASK_STATUS_SET.has(p.status as TaskStatus)
      );
    case "audit":
      return (
        isStr(p.id) &&
        isStr(p.who) &&
        isStr(p.what) &&
        isStr(p.when) &&
        isStr(p.entity) &&
        isStr(p.entityId) &&
        typeof p.privileged === "boolean"
      );
    default:
      return false;
  }
}

function isDemoState(v: unknown): v is DemoState {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  return (
    Array.isArray(s.recipes) &&
    s.recipes.every(isRecipe) &&
    Array.isArray(s.patches) &&
    s.patches.every(isPatch) &&
    (s.droppedAuditCount === undefined || typeof s.droppedAuditCount === "number")
  );
}

function encode(state: DemoState): string {
  const payload = Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Aláírás- és alak-ellenőrzés. Bármelyik lépés bukása a TELJES állapotot
 * eldobja — nincs részleges bizalom: vagy a teljes süti a miénk, aláírt és
 * jólformált, vagy nulláról indulunk.
 */
function decode(value: string): DemoState {
  try {
    const dot = value.lastIndexOf(".");
    if (dot === -1) return emptyState();
    const payload = value.slice(0, dot);
    const sig = value.slice(dot + 1);
    if (!safeEqual(sig, sign(payload))) return emptyState();

    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!isDemoState(parsed)) return emptyState();
    return { ...parsed, droppedAuditCount: parsed.droppedAuditCount ?? 0 };
  } catch {
    // Sérült vagy idegen süti-tartalom — tiszta lap, nem hiba.
    return emptyState();
  }
}

/**
 * Ha a kódolt állapot meghaladná a süti-korlátot, elsőként a NEM
 * privilegizált napló-patcheket dobjuk el, legrégebbitől kezdve.
 *
 * 🔒 A PRIVILEGIZÁLT bejegyzések (jóváhagyás, hozzáférés-kiadás) SOSEM esnek
 * ki elsőként. A korábbi verzió
 * sorrend nélkül, "az első audit patch"-et dobta, ami a gyakorlatban azt
 * jelentette, hogy a zászlóshajó sablon egyetlen végigkattintása (5.
 * jóváhagyás körül, mérve) már elkezdte törölni a "hozzáférés jóváhagyva"
 * sorokat, miközben maga a kiadott hozzáférés megmaradt — kiadott jogosultság
 * napló nélkül, támadó közreműködése nélkül.
 *
 * Ha a nem-privilegizált napló-patchek elfogytak és MÉG MINDIG túlméretes,
 * csak ekkor esik ki privilegizált audit-patch is (legrégebbi elöl) — ez
 * SZÁMOLVA van (`droppedAuditCount`), a napló-nézet ki is írja, hogy ne
 * csendben vesszen el.
 */
function trimToBudget(state: DemoState): DemoState {
  const trimmed: DemoState = {
    recipes: [...state.recipes],
    patches: [...state.patches],
    droppedAuditCount: state.droppedAuditCount,
  };

  const dropOldestAudit = (onlyNonPrivileged: boolean): boolean => {
    const idx = trimmed.patches.findIndex(
      (p) => p.t === "audit" && (!onlyNonPrivileged || !p.privileged),
    );
    if (idx === -1) return false;
    trimmed.patches.splice(idx, 1);
    trimmed.droppedAuditCount += 1;
    return true;
  };

  while (encode(trimmed).length > MAX_BYTES) {
    if (dropOldestAudit(true)) continue;
    if (dropOldestAudit(false)) continue;
    if (trimmed.recipes.length > 1) {
      trimmed.recipes.shift();
      continue;
    }
    // Egyetlen recept, csak funkcionális (task/access/approval) patch maradt,
    // mégis túlméretes — a demóban ez a normál használatban nem érhető el
    // (a szabálymotor tesztjei szerint egyetlen teljes belépő-folyamat is
    // jóval a keret alatt marad), de inkább üres lapot adunk, mint hibát.
    return emptyState();
  }

  return trimmed;
}

export async function readState(): Promise<DemoState> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  return raw ? decode(raw) : emptyState();
}

/**
 * Olvas, módosít, ír — egy körben, hogy a kérésen belüli több mutáció
 * (pl. jóváhagyás + feladat-lezárás ugyanabban a hívásban) egyetlen
 * süti-írásba kerüljön.
 */
export async function writeState<T>(
  mutate: (state: DemoState) => T | Promise<T>,
): Promise<T> {
  const jar = await cookies();
  const current = decode(jar.get(COOKIE)?.value ?? "");
  const result = await mutate(current);
  const trimmed = trimToBudget(current);

  jar.set(COOKIE, encode(trimmed), {
    httpOnly: true,
    sameSite: "lax",
    // NEM `NODE_ENV === "production"`: a `next start` lokálisan is production
    // módban fut, HTTP felett — egy `Secure` sütit a böngésző HTTP-n csendben
    // eldobna. A tényleges protokoll a helyes jel: Vercel mögött
    // `x-forwarded-proto` mindig https, lokális HTTP-n hiányzik.
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 6 * 60 * 60,
  });

  return result;
}

export async function resetState(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
