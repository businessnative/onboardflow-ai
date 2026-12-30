import type {
  AccessStatus,
  Criticality,
  OwnerTeam,
  RunStage,
  TaskCategory,
  TaskStatus,
} from "./domain/types";

/**
 * Megjelenítési leképezések és formázók.
 *
 * MIÉRT KÜLÖN: a domain rétegben angol kulcsok élnek (ezek kerülnének az
 * adatbázisba), a felületen viszont magyar szöveg kell. Ha a kettő
 * összekeveredne, minden felirat-javítás adatmigrációt igényelne.
 */

/* ── Feliratok ───────────────────────────────────────────────────────────── */

export const ACCESS_LABEL: Record<AccessStatus, string> = {
  REQUESTED: "Igényelve",
  APPROVED: "Jóváhagyva",
  PROVISIONING: "Kiadás alatt",
  COMPLETED: "Kiadva",
  REJECTED: "Elutasítva",
};

export const TASK_LABEL: Record<TaskStatus, string> = {
  PENDING: "Nyitott",
  IN_PROGRESS: "Folyamatban",
  BLOCKED: "Blokkolt",
  COMPLETED: "Kész",
};

export const STAGE_LABEL: Record<RunStage, string> = {
  SIGNED_OFFER: "Aláírt ajánlat",
  EMPLOYEE_PROFILE: "Munkatársi profil",
  ROLE_DETECTION: "Szerep felismerése",
  ROLE_TEMPLATE: "Sablon kiválasztva",
  TASK_GENERATION: "Feladatok generálva",
  APPROVALS: "Jóváhagyások",
  ACCOUNT_REQUESTS: "Fiókigénylések",
  EQUIPMENT: "Eszközök",
  TRAINING: "Képzés",
  REMINDERS: "Emlékeztetők",
  READY: "Készen áll",
};

export const CRITICALITY_LABEL: Record<Criticality, string> = {
  high: "Kritikus",
  medium: "Fontos",
  low: "Ráér",
};

export const CATEGORY_LABEL: Record<TaskCategory, string> = {
  HR: "HR",
  IT: "IT",
  ACCESS: "Hozzáférés",
  EQUIPMENT: "Eszköz",
  TRAINING: "Képzés",
  MANAGER: "Vezetői",
  FINANCE: "Pénzügy",
};

export const TEAM_LABEL: Record<OwnerTeam, string> = {
  HR: "HR",
  IT: "IT",
  Manager: "Vezető",
  Finance: "Pénzügy",
  Security: "Biztonság",
  Facilities: "Üzemeltetés",
};

/* ── Állapot-osztályok ───────────────────────────────────────────────────── */

export function accessTone(status: AccessStatus): string {
  switch (status) {
    case "COMPLETED":
      return "status-ok";
    case "APPROVED":
    case "PROVISIONING":
      return "status-accent";
    case "REJECTED":
      return "status-danger";
    default:
      return "status-warn";
  }
}

export function taskTone(status: TaskStatus): string {
  switch (status) {
    case "COMPLETED":
      return "status-ok";
    case "IN_PROGRESS":
      return "status-accent";
    case "BLOCKED":
      return "status-warn";
    default:
      return "status-neutral";
  }
}

/** A haladás-sáv színe. Kritikus hiány mellett nem nézhet ki késznek. */
export function progressTone(percent: number, criticalMissing: number): string {
  if (criticalMissing > 0) return percent >= 60 ? "is-warn" : "is-danger";
  return "";
}

/* ── Formázók ────────────────────────────────────────────────────────────── */

const MONTHS = [
  "január",
  "február",
  "március",
  "április",
  "május",
  "június",
  "július",
  "augusztus",
  "szeptember",
  "október",
  "november",
  "december",
];

/** „2026. szeptember 2.” — a magyar dátumforma, pont a nap után. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${y}. ${MONTHS[m - 1]} ${d}.`;
}

/** Rövid alak táblázatba: „09. 02.” */
export function formatShort(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${m}. ${d}.`;
}

/**
 * Emberi távolság a mai naptól. A „3 nap múlva” többet mond egy HR-esnek,
 * mint egy dátum, amit fejben ki kell vonnia.
 */
export function relativeDays(fromIso: string, toIso: string): string {
  const diff = Math.round(
    (new Date(`${toIso}T00:00:00Z`).getTime() - new Date(`${fromIso}T00:00:00Z`).getTime()) /
      86_400_000,
  );
  if (diff === 0) return "ma";
  if (diff === 1) return "holnap";
  if (diff === -1) return "tegnap";
  if (diff > 0) return `${diff} nap múlva`;
  return `${Math.abs(diff)} napja`;
}

/** Magyar tizedesvessző, ezres szóközzel. */
export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString("hu-HU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
