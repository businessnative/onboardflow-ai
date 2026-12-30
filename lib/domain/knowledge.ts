import type { KnowledgeDocument } from "./types";

/**
 * A jóváhagyott belső tudásbázis.
 *
 * Az asszisztens KIZÁRÓLAG ezekből válaszolhat, és minden válaszához forrást
 * jelöl. Ami itt nincs benne, arra a helyes válasz az, hogy nem tudja — nem az,
 * hogy kitalálja. A `sections` bontás ezért fontos: a forrás nem a dokumentum,
 * hanem a bekezdés.
 */
export const KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: "kb-vacation",
    title: "Szabadság szabályzat",
    summary: "Hogyan igényelsz szabadságot, ki hagyja jóvá, mennyi jár és mi a határidő.",
    tags: ["szabadság", "távollét", "pihenőnap", "igénylés", "jóváhagyás"],
    owner: "HR",
    updatedAt: "2026-06-01",
    sections: [
      {
        heading: "Hogyan igényelsz szabadságot",
        body:
          "A szabadságot a HR-rendszerben rögzíted, legalább tíz munkanappal a tervezett első nap előtt. " +
          "Az igénylés a közvetlen vezetődhöz fut be, aki öt munkanapon belül dönt. Ha nem érkezik döntés, " +
          "a HR automatikusan emlékeztetőt küld neki.",
      },
      {
        heading: "Mennyi szabadság jár",
        body:
          "Teljes munkaidőben évi huszonöt munkanap alapszabadság jár, ehhez jön a törvény szerinti pótszabadság. " +
          "Részmunkaidőben arányosan számoljuk. A belépés évében a hónapok arányában jár.",
      },
      {
        heading: "Sürgős esetek",
        body:
          "Betegség vagy váratlan esemény esetén a munkanap első órájában jelzed a vezetődnek és a HR-nek. " +
          "A rendszerben ilyenkor is rögzíteni kell a távollétet, csak nem előre, hanem utólag.",
      },
    ],
  },
  {
    id: "kb-remote",
    title: "Távmunka szabályzat",
    summary: "Hány nap otthonról, mit kell hozzá biztosítani, hogyan jelzed.",
    tags: ["távmunka", "home office", "otthonról", "irodai jelenlét"],
    owner: "HR",
    updatedAt: "2026-05-18",
    sections: [
      {
        heading: "Heti keret",
        body:
          "Hetente legfeljebb három nap dolgozható otthonról. A csapatod közös irodai napja kötelező jelenlét, " +
          "ezt a vezetőd határozza meg. A keret a naptári hétre vonatkozik, nem vihető át.",
      },
      {
        heading: "Feltételek",
        body:
          "Távmunkához céges laptop, biztonságos hálózat és elérhető naptár kell. Nyilvános hálózatról csak " +
          "a céges VPN használatával csatlakozhatsz a belső rendszerekhez.",
      },
      {
        heading: "Bejelentés",
        body:
          "A távmunkanapot a naptáradban jelölöd, külön engedélyt nem kell kérni, ha a heti kereten belül vagy.",
      },
    ],
  },
  {
    id: "kb-expense",
    title: "Költségtérítés szabályzat",
    summary: "Milyen költség számolható el, milyen bizonylattal és milyen határidővel.",
    tags: ["költség", "számla", "elszámolás", "utazás", "térítés"],
    owner: "Finance",
    updatedAt: "2026-07-02",
    sections: [
      {
        heading: "Mit lehet elszámolni",
        body:
          "Ügyfélhez kapcsolódó utazás, szakmai képzés, szakkönyv és a munkavégzéshez szükséges eszköz " +
          "számolható el. Ötvenezer forint fölött előzetes vezetői jóváhagyás kell.",
      },
      {
        heading: "Bizonylat és határidő",
        body:
          "A céges névre és adószámra kiállított számlát a tárgyhónapot követő ötödik munkanapig töltöd fel " +
          "a pénzügyi rendszerbe. A késve beadott számlát a következő havi zárásban tudjuk kifizetni.",
      },
      {
        heading: "Ki hagyja jóvá",
        body:
          "Százezer forintig a közvetlen vezető, fölötte a pénzügyi vezető hagyja jóvá. A jóváhagyás a " +
          "rendszerben történik, e-mailben küldött engedély nem elegendő.",
      },
    ],
  },
  {
    id: "kb-security",
    title: "Biztonsági szabályzat",
    summary: "Jelszókezelés, kétlépcsős azonosítás, eszközhasználat és hozzáférés-igénylés.",
    tags: ["biztonság", "jelszó", "hozzáférés", "adatvédelem", "jogosultság"],
    owner: "Security",
    updatedAt: "2026-07-20",
    sections: [
      {
        heading: "Jelszó és azonosítás",
        body:
          "Minden céges rendszerhez jelszókezelőben tárolt, egyedi jelszó tartozik, és kötelező a kétlépcsős " +
          "azonosítás. Jelszót soha nem osztunk meg, még csapaton belül sem.",
      },
      {
        heading: "Hozzáférés igénylése",
        body:
          "Hozzáférést a rendszerben igényelsz. Az igénylés önmagában nem jogosultság: a jóváhagyás után " +
          "az IT adja ki. Ügyféladatot vagy költést érintő rendszernél a vezető, emelt jogosultságnál " +
          "a biztonsági felelős hagyja jóvá.",
      },
      {
        heading: "Automatizmus korlátai",
        body:
          "Az onboarding rendszer előkészítheti és nyomon követheti az igényléseket, de jogosultságot nem " +
          "adhat ki magától. Minden kiadás mögött nevesített emberi jóváhagyás áll, ami naplózódik.",
      },
      {
        heading: "Eszközhasználat",
        body:
          "A céges laptop titkosított, a képernyőzár öt perc után bekapcsol. Eszközvesztést azonnal jelezni kell " +
          "a biztonsági felelősnek, aki távolról zárolja a gépet.",
      },
    ],
  },
  {
    id: "kb-handbook",
    title: "Munkatársi kézikönyv",
    summary: "Munkarend, csapatstruktúra, kommunikációs szokások és a beilleszkedés első hetei.",
    tags: ["kézikönyv", "munkarend", "csapat", "meeting", "beilleszkedés"],
    owner: "HR",
    updatedAt: "2026-06-28",
    sections: [
      {
        heading: "Munkarend",
        body:
          "A törzsidő tíz és tizenöt óra között van, ezen kívül rugalmas a beosztás. A napi munkaidő nyolc óra.",
      },
      {
        heading: "Rendszeres alkalmak",
        body:
          "A heti marketingmegbeszélés kedden tíz órakor van. Az értékesítési pipeline átnézése hétfőn kilenckor, " +
          "a fejlesztői tervezés szerdán tizenegykor. A teljes céges tájékoztató a hónap első csütörtökén, " +
          "tizenöt órakor.",
      },
      {
        heading: "Az első harminc nap",
        body:
          "Az első héten a biztonsági képzés és a vezetői fogadóbeszélgetés a fő pont. A harmincadik nap körül " +
          "közös visszajelzés következik a vezetőddel a beilleszkedésről és a következő időszak céljairól.",
      },
      {
        heading: "Kihez fordulj",
        body:
          "Szerződés és szabadság ügyben a HR-hez, eszköz és hozzáférés ügyben az IT-hez, költség ügyben a " +
          "pénzügyhöz fordulsz. A szakmai kérdések a közvetlen vezetődhöz tartoznak.",
      },
    ],
  },
  {
    id: "kb-marketing",
    title: "Marketing útmutató",
    summary: "Márkahasználat, arculati anyagok helye, kampányfolyamat és jóváhagyási pontok.",
    tags: ["marketing", "márka", "arculat", "brand guideline", "kampány"],
    owner: "Manager",
    updatedAt: "2026-07-11",
    sections: [
      {
        heading: "Hol van az arculati útmutató",
        body:
          "Az arculati útmutató a megosztott meghajtó Márka mappájában van, a Figma-munkaterületen pedig az " +
          "élő sablonok. A Márka mappát a vezetőd osztja meg veled a belépés hetében.",
      },
      {
        heading: "Kampányfolyamat",
        body:
          "A kampány brieffel indul, ezt a marketing vezető hagyja jóvá. Ezt követi a kreatív munka, a " +
          "szövegezés, majd a mérési terv. Élesítés csak jóváhagyott briefre és kész mérési tervre történhet.",
      },
      {
        heading: "Hirdetési költés",
        body:
          "Hirdetési fiókhoz csak vezetői jóváhagyással kapsz hozzáférést, mert a fiók valós költést indít. " +
          "A havi keretet a marketing vezető állítja be.",
      },
    ],
  },
  {
    id: "kb-it-access",
    title: "IT-hozzáférési útmutató",
    summary: "Milyen rendszerhez ki ad jóváhagyást, mennyi idő alatt készül el, mi a sorrend.",
    tags: ["IT", "hozzáférés", "fiók", "jóváhagyó", "CRM", "rendszer"],
    owner: "IT",
    updatedAt: "2026-07-25",
    sections: [
      {
        heading: "A sorrend",
        body:
          "Először a Google Workspace-fiók készül el, mert minden más belépés erre épül. Ezt követi a Slack, " +
          "majd a szerephez tartozó szakrendszerek.",
      },
      {
        heading: "Ki hagyja jóvá a CRM-hozzáférést",
        body:
          "A CRM-hozzáférést a belépő közvetlen vezetője hagyja jóvá, mert a rendszer teljes ügyféladatot " +
          "tartalmaz. Az IT csak a jóváhagyás után adja ki. Olvasási és írási jog külön kérhető.",
      },
      {
        heading: "Emelt jogosultság",
        body:
          "Felhőkörnyezethez, könyveléshez és banki nézethez emelt jogosultság kell. Ezeket a biztonsági, " +
          "illetve a pénzügyi felelős hagyja jóvá, és IT-jóváhagyás önmagában nem elegendő hozzájuk.",
      },
      {
        heading: "Átfutási idő",
        body:
          "Jóváhagyott igénylést az IT egy munkanapon belül teljesít. A kezdés előtti három napban beérkező " +
          "igénylésekre nem tudunk garanciát vállalni, ezért indul a folyamat a kezdés előtt egy héttel.",
      },
    ],
  },
];

export const documentById = (id: string): KnowledgeDocument | undefined =>
  KNOWLEDGE_DOCUMENTS.find((d) => d.id === id);
