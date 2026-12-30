# OnboardFlow AI

AI-asszisztált munkatárs-onboarding rendszer — bemutató a **NovaWorks** fiktív
cégnél.

A központi ígéret: az AI javasolhat szerepet és sablont, de **soha nem adhat
ki hozzáférést önállóan** — minden jogosultsági döntés emberi jóváhagyáshoz
kötött, és minden jogosultsági változás naplózódik. Ezt a szabálymotor
(`lib/domain/engine.ts`) kényszeríti ki, egységteszttel bizonyítva
(`tests/engine.test.ts`), és a `supabase/migrations/0001_init.sql` adatbázis-
szinten is megismétli — hogy közvetlen SQL-lel se lehessen megkerülni.

## Futtatás

```bash
npm install
cp .env.example .env.local   # töltsd ki, lásd a fájl kommentjeit
npm run dev
```

Kulcs/kredit nélkül is teljesen működik: a szerep-elemzés és a belső
asszisztens determinisztikus tartalék-logikával fut.

## Tesztek

```bash
npm test
```

A `lib/domain/` (szabálymotor) és a `lib/ai/` (promptinjekció elleni szűrők)
réteg szándékosan Next.js-mentes, ezért sima Node-dal futtatható, új
függőség nélkül. Amit ez NEM fed le — mert Next.js request-kontextust
igényel (sütik, fejlécek) —, azt élő szerver ellen kell ellenőrizni.

## Éles futtatás előtt KÖTELEZŐ

Lásd `.env.example` — két változót kell megadni:

- `DEMO_COOKIE_SECRET` — a demó-állapot süti HMAC-aláírásához
- `ALLOWED_HOST` — a saját domain(ek), amikről az írási kérések jöhetnek. Enélkül
  élesben minden írási végpont 403-at ad (szándékos viselkedés)

## Architektúra röviden

- **`lib/domain/`** — tiszta szabálymotor + törzsadat (sablonok, tudásbázis,
  seed). Nincs I/O, nincs Next-import — ez a rendszer szíve.
- **`lib/session.ts` + `lib/data/demo-adapter.ts`** — a nyilvános bemutató
  adatrétege. Az állapot a látogató SAJÁT, aláírt sütijében él, nem
  szerver-memóriában (lásd `lib/session.ts` fejrésze arról, miért nem
  működne egy egyszerű szerver-oldali Map Next.js/Vercel alatt).
- **`lib/data/supabase-adapter.ts`** — az éles út csonkja. Nincs élő
  projekthez kötve; a séma (`supabase/migrations/0001_init.sql`) valódi
  kapcsolódási pont, nem csak dokumentáció.
- **`lib/ai/`** — szerep-elemzés + belső asszisztens, mindkettő
  determinisztikus alappal és opcionális Claude-hívással.
- **`app/`** — Next.js
  App Router felület.

## Ismert korlátok (dokumentált, szándékos)

- A demó-adapter súlykorlátja miatt nagyon hosszú munkameneteknél a
  NEM jogosultsági naplóbejegyzések csonkolódhatnak — ez látható a
  `/hr/audit` oldalon, és a jogosultsági bejegyzések SOSEM esnek ki elsőként.
- A `lib/rate-limit.ts` sebességkorlátja példányonkénti, nem fiókszintű — a
  tényleges költség-plafont az Anthropic Console kiadási limitje adja.

## Építsd meg a sajátodat az AI-modelleddel

Töltsd le vagy klónozd a repót, nyisd meg a mappát az AI-fejlesztőeszközödben, és másold be ezt a kérést.

```text
Olvasd el a README.md és az AGENTS.md fájlt, és indítsd el a projektet.
Ebből szeretnék saját változatot. Előbb kérdezz ki, egyszerre egy kérdéssel.
Ezekre térj ki: a céged neve, az osztályok és a szerepek, a szükséges hozzáférések, a jóváhagyók és a belépési lépések.
Utána cseréld le a mintaadatokat az enyémekre, és futtasd le az ellenőrzést.
Ne találj ki ügyfélvéleményt, eredményt vagy számot. Ami hiányzik, azt kérdezd meg.
A végén mutasd meg az oldalt böngészőben, számítógépes és mobilos méretben is.
```

Ezeket a fájlokat érdemes először átírni: `content/brand.ts`, `lib/domain/seed.ts`, `lib/domain/role-templates.ts`, `lib/domain/knowledge.ts`.

## Licenc

A kód az MIT licenc szerint szabadon használható és módosítható, lásd a `LICENSE` fájlt. A betűkre és a stock fotókra a saját licencük vonatkozik.
