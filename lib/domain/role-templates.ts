import type { Department, Role, RoleTemplate, TaskBlueprint } from "./types";

/**
 * A NovaWorks törzsadata: osztályok, szerepek és a hozzájuk tartozó sablonok.
 *
 * A sablon a rendszer lényege: nem feladatlistát tárol, hanem ELŐÍRÁST. A
 * konkrét dátumot a generálás számolja a kezdés napjából (`dueOffsetDays`), a
 * függőségeket pedig a `key` értékek kötik össze — így ugyanaz a sablon
 * bármelyik kezdési dátumra helyes tervet ad.
 */

export const DEPARTMENTS: Department[] = [
  { id: "dept-sales", name: "Értékesítés", headEmployeeId: "emp-varga-zoltan" },
  { id: "dept-marketing", name: "Marketing", headEmployeeId: "emp-toth-eszter" },
  { id: "dept-ops", name: "Működés", headEmployeeId: "emp-balogh-marta" },
  { id: "dept-finance", name: "Pénzügy", headEmployeeId: "emp-kiss-peter" },
  { id: "dept-dev", name: "Fejlesztés", headEmployeeId: "emp-szabo-gergo" },
];

export const ROLES: Role[] = [
  {
    id: "role-marketing-manager",
    departmentId: "dept-marketing",
    title: "Marketing manager",
    // A lista SZÁNDÉKOSAN nem teljes. Egy valódi cégnél sem az: mindig érkezik
    // olyan megnevezés, amit még senki nem vett fel. Épp ezért van a
    // szerep-elemzésben második szint — a „Senior Growth Specialist” például
    // nincs itt, és ezért kerül a heurisztikához, illetve a modellhez.
    aliases: [
      "marketing manager",
      "marketingvezeto",
      "growth manager",
      "demand generation manager",
      "kampanymenedzser",
      "brand manager",
      "digital marketing manager",
    ],
  },
  {
    id: "role-sales-manager",
    departmentId: "dept-sales",
    title: "Értékesítési manager",
    aliases: [
      "sales manager",
      "ertekesitesi manager",
      "ertekesitesi vezeto",
      "account executive",
      "business development manager",
      "kulcsugyfel menedzser",
      "key account manager",
      "sales representative",
    ],
  },
  {
    id: "role-developer",
    departmentId: "dept-dev",
    title: "Fejlesztő",
    aliases: [
      "developer",
      "fejleszto",
      "szoftverfejleszto",
      "software engineer",
      "backend developer",
      "frontend developer",
      "full stack developer",
      "programozo",
    ],
  },
  {
    id: "role-ops-specialist",
    departmentId: "dept-ops",
    title: "Működési szakértő",
    aliases: [
      "operations specialist",
      "mukodesi szakerto",
      "operations manager",
      "folyamatszervezo",
      "office manager",
      "back office",
    ],
  },
  {
    id: "role-finance-analyst",
    departmentId: "dept-finance",
    title: "Pénzügyi elemző",
    aliases: [
      "finance analyst",
      "penzugyi elemzo",
      "controller",
      "konyvelo",
      "financial controller",
      "penzugyi munkatars",
    ],
  },
];

/* ── Közös feladatblokkok ────────────────────────────────────────────────── */

/**
 * Minden belépőnek jár, szereptől függetlenül. A `hrProfile` a teljes lánc
 * gyökere: amíg a HR profil nincs kész, egyetlen fiók sem igényelhető.
 */
const COMMON_TASKS: TaskBlueprint[] = [
  {
    key: "hrProfile",
    title: "HR-alapadatok rögzítése",
    description:
      "Személyes adatok, szerződés és adószám rögzítése a HR-nyilvántartásban. Ez a teljes onboarding kiindulópontja.",
    category: "HR",
    owner: "HR",
    dueOffsetDays: 7,
    criticality: "high",
  },
  {
    key: "contract",
    title: "Munkaszerződés aláírása",
    description: "Aláírt szerződés visszaérkezése és iktatása.",
    category: "HR",
    owner: "HR",
    dueOffsetDays: 5,
    criticality: "high",
    dependsOn: ["hrProfile"],
  },
  {
    key: "workspace",
    title: "Google Workspace-fiók létrehozása",
    description:
      "Céges e-mail cím, naptár és megosztott meghajtó beállítása. A többi rendszer belépése erre épül.",
    category: "ACCESS",
    owner: "IT",
    approver: "IT",
    dueOffsetDays: 3,
    criticality: "high",
    system: "Google Workspace",
    dependsOn: ["hrProfile"],
  },
  {
    key: "slack",
    title: "Slack-hozzáférés",
    description: "Munkatársi fiók és a szerephez tartozó csatornák hozzárendelése.",
    category: "ACCESS",
    owner: "IT",
    approver: "IT",
    dueOffsetDays: 2,
    criticality: "medium",
    system: "Slack",
    dependsOn: ["workspace"],
  },
  {
    key: "laptop",
    title: "Laptop előkészítése",
    description:
      "Eszköz kiválasztása, alapszoftverek telepítése, titkosítás bekapcsolása, átadás előkészítése.",
    category: "EQUIPMENT",
    owner: "IT",
    dueOffsetDays: 5,
    criticality: "high",
    dependsOn: ["contract"],
  },
  {
    key: "securityTraining",
    title: "Biztonsági alapképzés",
    description:
      "Jelszókezelés, adatvédelem, adathalászat felismerése. A belépés utáni első héten kötelező.",
    category: "TRAINING",
    owner: "Security",
    dueOffsetDays: -5,
    criticality: "high",
    dependsOn: ["workspace"],
  },
  {
    key: "managerWelcome",
    title: "Vezetői fogadóbeszélgetés",
    description:
      "Csapatbemutatás, az első harminc nap céljainak átbeszélése, kérdések.",
    category: "MANAGER",
    owner: "Manager",
    dueOffsetDays: 0,
    criticality: "medium",
    dependsOn: ["laptop"],
  },
  {
    key: "review30",
    title: "Harmincnapos visszajelzés",
    description: "Közös értékelés a beilleszkedésről és a következő időszak céljairól.",
    category: "MANAGER",
    owner: "Manager",
    dueOffsetDays: -30,
    criticality: "low",
    dependsOn: ["managerWelcome"],
  },
];

/** Segéd: közös blokk + szerep-specifikus feladatok egy listába. */
const withCommon = (specific: TaskBlueprint[]): TaskBlueprint[] => [...COMMON_TASKS, ...specific];

/* ── Sablonok ────────────────────────────────────────────────────────────── */

export const ROLE_TEMPLATES: RoleTemplate[] = [
  {
    id: "tpl-marketing-manager",
    roleId: "role-marketing-manager",
    departmentId: "dept-marketing",
    name: "Marketing manager",
    summary:
      "Kampányokért felelős szerep. A hirdetési és elemző fiókok jóváhagyáshoz kötöttek, mert költést és ügyféladatot érintenek.",
    tasks: withCommon([
      {
        key: "notion",
        title: "Notion-munkaterület",
        description: "Marketing munkaterület és a kampánynaptár megosztása.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 2,
        criticality: "medium",
        system: "Notion",
        dependsOn: ["workspace"],
      },
      {
        key: "crm",
        title: "CRM-hozzáférés",
        description:
          "Olvasási és kampány-szintű írási jog az ügyféladatbázisban. Ügyféladat, ezért vezetői jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 2,
        criticality: "high",
        system: "CRM",
        dependsOn: ["workspace"],
      },
      {
        key: "analytics",
        title: "Analytics-hozzáférés",
        description: "Webanalitika és riportok olvasási joga.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 1,
        criticality: "medium",
        system: "Analytics",
        dependsOn: ["workspace"],
      },
      {
        key: "metaBusiness",
        title: "Meta Business-hozzáférés",
        description:
          "Hirdetési fiók hozzárendelése. Költést érint, ezért vezetői jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 1,
        criticality: "medium",
        system: "Meta Business",
        dependsOn: ["workspace"],
      },
      {
        key: "googleAds",
        title: "Google Ads-hozzáférés",
        description:
          "Hirdetési fiók hozzárendelése. Költést érint, ezért vezetői jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 1,
        criticality: "medium",
        system: "Google Ads",
        dependsOn: ["workspace"],
      },
      {
        key: "figma",
        title: "Figma-hozzáférés",
        description: "Szerkesztői hely a márka- és kampányfájlokhoz.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 1,
        criticality: "low",
        system: "Figma",
        dependsOn: ["workspace"],
      },
      {
        key: "brandFolder",
        title: "Márkamappa átadása",
        description: "Logók, arculati útmutató, sablonok és fotóanyag megosztása.",
        category: "HR",
        owner: "Manager",
        dueOffsetDays: 1,
        criticality: "low",
        dependsOn: ["workspace"],
      },
    ]),
    equipment: ["Laptop", "Külső monitor", "Headset", "Belépőkártya"],
    training: [
      "Biztonsági alapképzés",
      "Márka és hangnem",
      "Kampányfolyamat a NovaWorksnál",
      "CRM-alapok marketingeseknek",
    ],
  },
  {
    id: "tpl-sales-manager",
    roleId: "role-sales-manager",
    departmentId: "dept-sales",
    name: "Értékesítési manager",
    summary:
      "Ügyfélkapcsolatért felelős szerep. A CRM és a hívórendszer teljes ügyféladatot lát, ezért mindkettő jóváhagyáshoz kötött.",
    tasks: withCommon([
      {
        key: "crm",
        title: "CRM-hozzáférés",
        description:
          "Teljes értékesítési nézet és pipeline-kezelés. Ügyféladat, ezért vezetői jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 2,
        criticality: "high",
        system: "CRM",
        dependsOn: ["workspace"],
      },
      {
        key: "callSystem",
        title: "Hívórendszer-hozzáférés",
        description:
          "Kimenő hívások és hívásrögzítés. Személyes adatot érint, ezért jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 1,
        criticality: "high",
        system: "Hívórendszer",
        dependsOn: ["workspace"],
      },
      {
        key: "salesDocs",
        title: "Értékesítési dokumentumtár",
        description: "Ajánlatsablonok, árlista és szerződésminták megosztása.",
        category: "HR",
        owner: "Manager",
        dueOffsetDays: 1,
        criticality: "medium",
        dependsOn: ["workspace"],
      },
      {
        key: "calendarSetup",
        title: "Foglalási naptár beállítása",
        description: "Nyilvános idősávok és a naptár szinkronizálása.",
        category: "IT",
        owner: "IT",
        dueOffsetDays: 1,
        criticality: "low",
        dependsOn: ["workspace"],
      },
      {
        key: "salesTraining",
        title: "Értékesítési képzés",
        description: "Terméktudás, kifogáskezelés, árazás és a NovaWorks folyamata.",
        category: "TRAINING",
        owner: "Manager",
        dueOffsetDays: -7,
        criticality: "medium",
        dependsOn: ["salesDocs"],
      },
    ]),
    equipment: ["Laptop", "Headset", "Céges telefon", "Belépőkártya"],
    training: [
      "Biztonsági alapképzés",
      "Terméktudás",
      "CRM és pipeline-kezelés",
      "Ajánlatadás és árazás",
    ],
  },
  {
    id: "tpl-developer",
    roleId: "role-developer",
    departmentId: "dept-dev",
    name: "Fejlesztő",
    summary:
      "Kódbázishoz férő szerep. A felhőkörnyezet emelt jogosultság, ezért biztonsági jóváhagyás nélkül nem adható ki.",
    tasks: withCommon([
      {
        key: "github",
        title: "GitHub-hozzáférés",
        description: "Szervezeti tagság és a szerephez tartozó tárolók olvasási joga.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 2,
        criticality: "high",
        system: "GitHub",
        dependsOn: ["workspace"],
      },
      {
        key: "issueTracker",
        title: "Feladatkövető-hozzáférés",
        description: "Projektek, sprintek és hibajegyek elérése.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 2,
        criticality: "medium",
        system: "Feladatkövető",
        dependsOn: ["workspace"],
      },
      {
        key: "cloudEnv",
        title: "Fejlesztői felhőkörnyezet igénylése",
        description:
          "Éles adathoz közeli környezet. Emelt jogosultság, ezért biztonsági jóváhagyás kell, és az AI önmagában nem adhatja ki.",
        category: "ACCESS",
        owner: "IT",
        approver: "Security",
        dueOffsetDays: 1,
        criticality: "high",
        system: "Felhőkörnyezet",
        dependsOn: ["github", "securityTraining"],
      },
      {
        key: "devDocs",
        title: "Fejlesztői dokumentáció",
        description: "Architektúra, kódolási elvek, kiadási folyamat átadása.",
        category: "TRAINING",
        owner: "Manager",
        dueOffsetDays: 0,
        criticality: "medium",
        dependsOn: ["github"],
      },
      {
        key: "firstPr",
        title: "Első összefésülési kérés",
        description: "Kis, biztonságos változtatás végigvitele a teljes folyamaton.",
        category: "TRAINING",
        owner: "Manager",
        dueOffsetDays: -10,
        criticality: "low",
        dependsOn: ["devDocs", "cloudEnv"],
      },
    ]),
    equipment: ["Laptop", "Két külső monitor", "Headset", "Belépőkártya"],
    training: [
      "Biztonsági alapképzés",
      "Architektúra áttekintése",
      "Kódolási elvek és felülvizsgálat",
      "Kiadási folyamat",
    ],
  },
  {
    id: "tpl-ops-specialist",
    roleId: "role-ops-specialist",
    departmentId: "dept-ops",
    name: "Működési szakértő",
    summary: "Belső folyamatokat vivő szerep, elsősorban dokumentum- és feladatkezelő rendszerekkel.",
    tasks: withCommon([
      {
        key: "notion",
        title: "Notion-munkaterület",
        description: "Folyamatleírások és a működési kézikönyv megosztása.",
        category: "ACCESS",
        owner: "IT",
        approver: "IT",
        dueOffsetDays: 2,
        criticality: "medium",
        system: "Notion",
        dependsOn: ["workspace"],
      },
      {
        key: "crm",
        title: "Olvasási CRM-hozzáférés",
        description: "Riportokhoz szükséges olvasási jog. Ügyféladat, ezért jóváhagyás kell.",
        category: "ACCESS",
        owner: "IT",
        approver: "Manager",
        dueOffsetDays: 2,
        criticality: "medium",
        system: "CRM",
        dependsOn: ["workspace"],
      },
      {
        key: "processTraining",
        title: "Folyamatképzés",
        description: "A NovaWorks belső folyamatai, felelősök és eszkalációs útvonalak.",
        category: "TRAINING",
        owner: "Manager",
        dueOffsetDays: -7,
        criticality: "medium",
        dependsOn: ["notion"],
      },
    ]),
    equipment: ["Laptop", "Külső monitor", "Belépőkártya"],
    training: ["Biztonsági alapképzés", "Belső folyamatok", "Dokumentumkezelés"],
  },
  {
    id: "tpl-finance-analyst",
    roleId: "role-finance-analyst",
    departmentId: "dept-finance",
    name: "Pénzügyi elemző",
    summary:
      "Pénzügyi adathoz férő szerep. A könyvelési rendszer emelt jogosultság, csak pénzügyi vezetői jóváhagyással.",
    tasks: withCommon([
      {
        key: "accounting",
        title: "Hozzáférés a könyvelési rendszerhez",
        description:
          "Pénzügyi adat, emelt jogosultság. Csak pénzügyi vezetői jóváhagyással adható ki.",
        category: "ACCESS",
        owner: "IT",
        approver: "Finance",
        dueOffsetDays: 2,
        criticality: "high",
        system: "Könyvelés",
        dependsOn: ["workspace", "securityTraining"],
      },
      {
        key: "bankView",
        title: "Banki nézet igénylése",
        description: "Csak olvasási jog a céges számlákhoz, négy szem elve szerint.",
        category: "ACCESS",
        owner: "IT",
        approver: "Finance",
        dueOffsetDays: 1,
        criticality: "high",
        system: "Bank",
        dependsOn: ["accounting"],
      },
      {
        key: "reportingTraining",
        title: "Riportolási képzés",
        description: "Havi zárás, kontrolling nézetek, adatforrások.",
        category: "TRAINING",
        owner: "Finance",
        dueOffsetDays: -14,
        criticality: "medium",
        dependsOn: ["accounting"],
      },
    ]),
    equipment: ["Laptop", "Külső monitor", "Belépőkártya"],
    training: ["Biztonsági alapképzés", "Havi zárás", "Kontrolling nézetek"],
  },
];

/* ── Kikeresők ───────────────────────────────────────────────────────────── */

export const templateById = (id: string): RoleTemplate | undefined =>
  ROLE_TEMPLATES.find((t) => t.id === id);

export const templateByRoleId = (roleId: string): RoleTemplate | undefined =>
  ROLE_TEMPLATES.find((t) => t.roleId === roleId);

export const departmentById = (id: string): Department | undefined =>
  DEPARTMENTS.find((d) => d.id === id);

export const roleById = (id: string): Role | undefined => ROLES.find((r) => r.id === id);
