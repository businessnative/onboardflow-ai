-- ═══════════════════════════════════════════════════════════════════════════
-- OnboardFlow AI — adatbázis séma
--
-- Ez az ÉLES út sémája. A nyilvános bemutató nem ezen fut (ott munkamenet-
-- hatókörű, sütiben élő adat van, hogy a látogatók ne írjanak egymásra),
-- de a szabálymotor ugyanaz marad — csak a tárolás cserélődik.
--
-- A séma három dolgot kényszerít ki adatbázis-szinten, nem alkalmazás-szinten:
--   1. Kiadott hozzáférés nem létezhet jóváhagyás nélkül (trigger).
--   2. Minden jogosultsági változás naplózódik (trigger).
--   3. Munkatárs csak a saját adatát látja, vezető a csapatáét (RLS).
--
-- Azért adatbázis-szinten, mert az alkalmazás cserélhető, a szabály nem.
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ── Felsorolt típusok ──────────────────────────────────────────────────────

create type run_stage as enum (
  'SIGNED_OFFER', 'EMPLOYEE_PROFILE', 'ROLE_DETECTION', 'ROLE_TEMPLATE',
  'TASK_GENERATION', 'APPROVALS', 'ACCOUNT_REQUESTS', 'EQUIPMENT',
  'TRAINING', 'REMINDERS', 'READY'
);

create type access_status as enum (
  'REQUESTED', 'APPROVED', 'PROVISIONING', 'COMPLETED', 'REJECTED'
);

create type task_status as enum ('PENDING', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED');
create type criticality as enum ('low', 'medium', 'high');
create type employment_type as enum ('full-time', 'part-time', 'contractor');
create type equipment_status as enum ('PENDING', 'ORDERED', 'ASSIGNED', 'RETURNED');
create type owner_team as enum ('HR', 'IT', 'Manager', 'Finance', 'Security', 'Facilities');
create type approval_decision as enum ('APPROVED', 'REJECTED');

-- ── 1. departments ─────────────────────────────────────────────────────────

create table departments (
  id text primary key,
  name text not null,
  head_employee_id uuid,
  created_at timestamptz not null default now()
);

-- ── 2. employees ───────────────────────────────────────────────────────────

create table employees (
  id uuid primary key default gen_random_uuid(),
  -- A bejelentkezéshez kötés. Null, amíg a belépő nem kapott fiókot.
  auth_user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  personal_email text,
  company_email text,
  role_title text not null,
  department_id text not null references departments (id),
  manager_id uuid references employees (id) on delete set null,
  start_date date not null,
  exit_date date,
  location text not null default 'Budapest',
  employment_type employment_type not null default 'full-time',
  created_at timestamptz not null default now(),
  -- Egy munkatárs nem lehet a saját vezetője.
  constraint manager_not_self check (manager_id is null or manager_id <> id)
);

create index employees_manager_idx on employees (manager_id);
create index employees_department_idx on employees (department_id);

alter table departments
  add constraint departments_head_fk
  foreign key (head_employee_id) references employees (id) on delete set null;

-- ── 3. roles ───────────────────────────────────────────────────────────────

create table roles (
  id text primary key,
  department_id text not null references departments (id),
  title text not null,
  -- Alternatív megnevezések a szerep-felismeréshez.
  aliases text[] not null default '{}'
);

-- ── 4. role_templates ──────────────────────────────────────────────────────

create table role_templates (
  id text primary key,
  role_id text not null references roles (id),
  department_id text not null references departments (id),
  name text not null,
  summary text not null,
  -- A feladat-előírás. Azért jsonb, mert sablononként eltérő hosszú, és a
  -- generálás egyben olvassa; sosem kérdezünk rá egyetlen mezőre.
  task_blueprint jsonb not null default '[]'::jsonb,
  equipment text[] not null default '{}',
  training text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ── 5. onboarding_runs ─────────────────────────────────────────────────────

create table onboarding_runs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  template_id text not null references role_templates (id),
  stage run_stage not null default 'TASK_GENERATION',
  created_at timestamptz not null default now(),
  ready_at timestamptz
);

create index onboarding_runs_employee_idx on onboarding_runs (employee_id);

-- ── 6. onboarding_tasks ────────────────────────────────────────────────────

create table onboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references onboarding_runs (id) on delete cascade,
  blueprint_key text not null,
  title text not null,
  description text not null,
  category text not null,
  owner owner_team not null,
  approver owner_team,
  due_date date not null,
  status task_status not null default 'PENDING',
  criticality criticality not null default 'medium',
  system text,
  completed_at timestamptz,
  -- Lezárt feladatnak van lezárási időpontja, nyitottnak nincs.
  constraint completed_has_timestamp check (
    (status = 'COMPLETED' and completed_at is not null)
    or (status <> 'COMPLETED' and completed_at is null)
  ),
  unique (run_id, blueprint_key)
);

create index onboarding_tasks_run_idx on onboarding_tasks (run_id);
create index onboarding_tasks_status_idx on onboarding_tasks (status);

-- ── 7. task_dependencies ───────────────────────────────────────────────────

create table task_dependencies (
  task_id uuid not null references onboarding_tasks (id) on delete cascade,
  depends_on_task_id uuid not null references onboarding_tasks (id) on delete cascade,
  primary key (task_id, depends_on_task_id),
  -- Önmagára mutató függőség végtelen várakozás lenne.
  constraint no_self_dependency check (task_id <> depends_on_task_id)
);

-- ── 8. access_requests ─────────────────────────────────────────────────────

create table access_requests (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null unique references onboarding_tasks (id) on delete cascade,
  run_id uuid not null references onboarding_runs (id) on delete cascade,
  system text not null,
  requested_by text not null,
  requested_at timestamptz not null default now(),
  status access_status not null default 'REQUESTED',
  -- Emelt jogosultság: nem IT dönt róla, hanem üzleti vagy biztonsági felelős.
  privileged boolean not null default false
);

create index access_requests_run_idx on access_requests (run_id);
create index access_requests_status_idx on access_requests (status);

-- ── 9. approvals ───────────────────────────────────────────────────────────

create table approvals (
  id uuid primary key default gen_random_uuid(),
  access_request_id uuid not null references access_requests (id) on delete cascade,
  approver_team owner_team not null,
  decision approval_decision not null,
  decided_by text not null,
  decided_at timestamptz not null default now(),
  note text
);

create index approvals_request_idx on approvals (access_request_id);

-- ── 10. equipment ──────────────────────────────────────────────────────────

create table equipment (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  item text not null,
  status equipment_status not null default 'PENDING',
  serial text
);

create index equipment_employee_idx on equipment (employee_id);

-- ── 11. knowledge_documents ────────────────────────────────────────────────

create table knowledge_documents (
  id text primary key,
  title text not null,
  summary text not null,
  -- [{heading, body}] — az asszisztens SZAKASZRA hivatkozik, nem dokumentumra.
  sections jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  owner owner_team not null,
  -- Csak a jóváhagyott dokumentum kerülhet az asszisztens elé.
  approved boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ── 12. reminders ──────────────────────────────────────────────────────────

create table reminders (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references onboarding_runs (id) on delete cascade,
  trigger_offset_days integer not null,
  message text not null,
  audience owner_team not null,
  fired_at timestamptz
);

create index reminders_run_idx on reminders (run_id);

-- ── 13. audit_logs ─────────────────────────────────────────────────────────

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  -- Az alkalmazás által állított név ("Tóth Eszter (vezető)") — olvasható,
  -- de a hívó fél állítja, tehát ÖNMAGÁBAN nem hiteles.
  who text not null,
  -- 🔒 Az
  -- eredeti javítás `session_user`-t szánt hiteles forrásnak — élő SQL-teszt
  -- viszont megmutatta, hogy ez Supabase-en ÉRTÉKTELEN védelem lenne:
  -- PostgREST/a connection pooler MINDEN API-kérést UGYANAZZAL a megosztott
  -- adatbázis-szerepkörrel intéz (`authenticator`/`authenticated`), a
  -- ténylegesen bejelentkezett felhasználó a JWT-ből, `auth.uid()`-ből derül
  -- ki — a `session_user` így minden kérésnél ugyanaz az érték volna,
  -- függetlenül attól, KI hívta ténylegesen. A trigger ezért `auth.uid()`-ot
  -- ír be elsődlegesen, és csak akkor esik vissza `session_user`-re, ha az
  -- `auth.uid()` üres (pl. migrációs/service-role kontextus, ahol nincs
  -- felhasználói JWT).
  db_actor text not null,
  what text not null,
  occurred_at timestamptz not null default now(),
  entity text not null,
  entity_id text not null,
  old_value jsonb,
  new_value jsonb,
  privileged boolean not null default false
);

create index audit_logs_entity_idx on audit_logs (entity, entity_id);
create index audit_logs_time_idx on audit_logs (occurred_at desc);

-- ── 14. offboarding_runs ───────────────────────────────────────────────────

create table offboarding_runs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  started_at timestamptz not null default now(),
  -- [{key, title, description, owner, status, criticality}]
  steps jsonb not null default '[]'::jsonb
);

-- ═══════════════════════════════════════════════════════════════════════════
-- TRIGGEREK — a két szabály, ami nem lehet az alkalmazásé
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Kiadott hozzáférés nem létezhet jóváhagyás nélkül.
--
-- Ez ugyanaz a szabály, amit a szabálymotor is véd, de itt az adatbázis
-- mondja ki. Ha valaki megkerüli az alkalmazást — közvetlen SQL, másik
-- szolgáltatás, elrontott migráció —, ez akkor is megfogja.
--
-- 🔒 A korábbi verzió csak azt
-- nézte, létezik-e BÁRMILYEN `APPROVED` sor — ez három ponton gyengébb volt,
-- mint a `lib/domain/engine.ts` szabálymotor:
--   1. Nem volt állapotgép: REQUESTED → COMPLETED közvetlen ugrást átengedte.
--   2. Egy KÉSŐBBI elutasítást figyelmen kívül hagyott — ha egy vezető
--      jóváhagyott, majd a Security elutasított, a régi APPROVED sor miatt
--      a kiadás mégis átment volna.
--   3. Nem nézte, hogy a jóváhagyó a MEGFELELŐ csapat-e — egy vezető, aki
--      jogosan írhat `approver_team = 'Manager'` sort a saját beosztottjára,
--      ezzel egy Security-szintű igénylést is kielégített volna.
--
-- SECURITY DEFINER + SET search_path: a trigger a tábla TULAJDONOSÁNAK
-- jogosultságával fut, ezért a saját RLS-szabályai nem állják útját (ez nem
-- kerülőút — pontosan ez a trigger dolga: az alkalmazói jogosultságtól
-- FÜGGETLENÜL kikényszeríteni a szabályt).
create or replace function enforce_access_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  required_team owner_team;
  latest_decision approval_decision;
  prev_status access_status;
begin
  if new.status not in ('PROVISIONING', 'COMPLETED') then
    return new;
  end if;

  -- 1. Állapotgép: PROVISIONING csak APPROVED-ból, COMPLETED csak
  -- PROVISIONING-ból nyitható — ugyanaz a lánc, mint az alkalmazás oldalán.
  prev_status := case when tg_op = 'UPDATE' then old.status else null end;
  if new.status = 'PROVISIONING' and prev_status is distinct from 'APPROVED' then
    raise exception
      'A(z) % hozzáférés csak jóváhagyott (APPROVED) állapotból léphet kiadás alá (igénylés: %, jelenlegi: %).',
      new.system, new.id, prev_status
      using errcode = 'check_violation';
  end if;
  if new.status = 'COMPLETED' and prev_status is distinct from 'PROVISIONING' then
    raise exception
      'A(z) % hozzáférés csak kiadás alatti (PROVISIONING) állapotból zárható le (igénylés: %, jelenlegi: %).',
      new.system, new.id, prev_status
      using errcode = 'check_violation';
  end if;

  -- 2-3. A feladathoz rendelt jóváhagyó csapat a MÉRVADÓ jóváhagyás forrása,
  -- és a LEGUTÓBBI (nem csak bármelyik) döntés számít — ha az elutasítás
  -- későbbi, mint a jóváhagyás, a kiadás nem mehet át.
  select approver into required_team from onboarding_tasks where id = new.task_id;

  select decision into latest_decision
  from approvals
  where access_request_id = new.id
    and (required_team is null or approver_team = required_team)
  order by decided_at desc, id desc
  limit 1;

  if latest_decision is distinct from 'APPROVED' then
    -- A `raise exception` formátum-sztringje NEM lehet futásidejű
    -- kifejezés (`||`-lel összefűzött literál) — ezért előbb egy változóba
    -- épül, csak utána megy a `raise`-be egyetlen `%`-ként.
    raise exception '%', format(
      'A(z) %s hozzáférés nem adható ki: nincs érvényes, a megfelelő ' ||
      'csapattól származó, még nem felülírt jóváhagyás (igénylés: %s).',
      new.system, new.id
    )
    using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger access_requests_require_approval
  before insert or update of status on access_requests
  for each row
  execute function enforce_access_approval();

-- 2. Minden jogosultsági változás naplózódik.
--
-- Nem az alkalmazás jóindulatán múlik: az INSERT és az UPDATE is ír naplót,
-- akárhonnan jön. A `who` az alkalmazás állítása (olvasható, de nem hiteles),
-- a `db_actor` az adatbázis saját, felül nem írható nézete — lásd a
-- megjegyzést az `audit_logs` táblánál.
--
-- 🔒 `SECURITY DEFINER` nélkül a
-- függvény a HÍVÓ jogosultságával futott volna, a hívó pedig tipikusan egy
-- `authenticated` szerepkör, aminek az `audit_no_write` RLS-szabálya
-- (`with check (false)`) TILTJA a beszúrást — vagyis maga a naplózó trigger
-- akadt volna el RLS-hibán minden egyes privilegizált módosításnál, és az
-- egész tranzakció visszagördült volna. A `SECURITY DEFINER` a tábla
-- TULAJDONOSÁNAK jogosultságával futtatja a beszúrást, amit az RLS nem
-- korlátoz — így a napló pontosan azoknál a műveleteknél működik, amiknél a
-- legfontosabb volna.
create or replace function log_privileged_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text;
  hiteles_actor text;
begin
  actor := coalesce(
    current_setting('app.acting_user', true),
    current_setting('request.jwt.claim.email', true),
    session_user
  );

  -- A hiteles forrás `auth.uid()` — ezt a kliens nem tudja felülírni, mert
  -- Supabase a saját, ellenőrzött JWT-jéből tölti. `session_user` csak akkor
  -- a végső tartalék, ha nincs bejelentkezett felhasználói kontextus (pl.
  -- migráció vagy service-role hívás).
  hiteles_actor := coalesce(auth.uid()::text, session_user);

  insert into audit_logs (who, db_actor, what, entity, entity_id, old_value, new_value, privileged)
  values (
    actor,
    hiteles_actor,
    tg_op || ' ' || tg_table_name,
    tg_table_name,
    coalesce(new.id::text, old.id::text),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    to_jsonb(new),
    true
  );

  return new;
end;
$$;

create trigger access_requests_audit
  after insert or update on access_requests
  for each row
  execute function log_privileged_change();

create trigger approvals_audit
  after insert or update on approvals
  for each row
  execute function log_privileged_change();

-- 3. A folyamat READY állapota nem állítható kézzel, ha van nyitott feladat —
-- se a folyamat, se egyetlen feladat felől.
--
-- 🔒 a korábbi verzió csak
-- `before update of stage`-re futott, `insert`-re nem — egy `insert into
-- onboarding_runs (..., stage) values (..., 'READY')` átment volna egy üres
-- feladatlistával (az `exists` üres futáson hamis), majd alá tetszőleges
-- számú nyitott feladat beszúrható lett volna: a folyamat READY maradt volna,
-- miközben van elmaradás. A második trigger ezt zárja a MÁSIK irányból: ha a
-- folyamat már READY, egyetlen feladata sem térhet vissza nyitott állapotba
-- anélkül, hogy a folyamat állapota is frissülne.
create or replace function enforce_ready_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stage = 'READY' then
    if exists (
      select 1 from onboarding_tasks t
      where t.run_id = new.id and t.status <> 'COMPLETED'
    ) then
      raise exception
        'A folyamat nem állítható READY állapotba, amíg van nyitott feladat (folyamat: %).',
        new.id
        using errcode = 'check_violation';
    end if;
    new.ready_at := coalesce(new.ready_at, now());
  end if;
  return new;
end;
$$;

create trigger onboarding_runs_ready_guard
  before insert or update of stage on onboarding_runs
  for each row
  execute function enforce_ready_stage();

create or replace function enforce_ready_stage_tasks()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'COMPLETED' then
    if exists (
      select 1 from onboarding_runs r where r.id = new.run_id and r.stage = 'READY'
    ) then
      raise exception '%', format(
        'A folyamat már READY állapotban van — egy feladat nem térhet vissza ' ||
        'nyitott állapotba anélkül, hogy a folyamat állapota is frissülne (feladat: %s).',
        new.id
      )
      using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger onboarding_tasks_ready_guard
  before insert or update of status on onboarding_tasks
  for each row
  execute function enforce_ready_stage_tasks();

-- ═══════════════════════════════════════════════════════════════════════════
-- SORSZINTŰ JOGOSULTSÁG (RLS)
--
-- Az alapelv: aki belép, alapból SEMMIT nem lát. Onnan nyitunk, ahol
-- indokolt — nem fordítva. A HR és az IT szerepkör a JWT-ből jön.
-- ═══════════════════════════════════════════════════════════════════════════

alter table employees enable row level security;
alter table onboarding_runs enable row level security;
alter table onboarding_tasks enable row level security;
alter table task_dependencies enable row level security;
alter table access_requests enable row level security;
alter table approvals enable row level security;
alter table equipment enable row level security;
alter table reminders enable row level security;
alter table audit_logs enable row level security;
alter table offboarding_runs enable row level security;
alter table knowledge_documents enable row level security;
alter table departments enable row level security;
alter table roles enable row level security;
alter table role_templates enable row level security;

-- Szerepkör-vizsgálat a JWT app_metadata mezőjéből.
create or replace function has_role(target text)
returns boolean
language sql
stable
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = target,
    false
  );
$$;

-- A bejelentkezett felhasználó munkatársi azonosítója.
--
-- 🔒 VÉGTELEN RLS-REKURZIÓ.
-- Az `employees_self_read` szabály ezt a függvényt hívja; e nélkül a
-- `SECURITY DEFINER` nélkül a függvény saját `select ... from employees`
-- lekérdezése ÚJRA kiértékelné az `employees_self_read` szabályt (hiszen a
-- táblát a hívó jogosultságával nézné), az pedig újra hívná ezt a
-- függvényt — Postgres `42P17 infinite recursion detected in policy for
-- relation "employees"` hibával állt volna le. A `SECURITY DEFINER` a
-- függvény TULAJDONOSÁNAK jogosultságával futtatja a lekérdezést, ami nem
-- esik át az RLS-en, tehát a rekurzió meg sem indul. A `manages()` ugyanezt
-- örökölte volna, mert ez a függvényt hívja.
create or replace function current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from employees where auth_user_id = auth.uid() limit 1;
$$;

-- Igaz, ha a megadott munkatárs a hívó beosztottja.
create or replace function manages(target_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from employees e
    where e.id = target_employee
      and e.manager_id = current_employee_id()
  );
$$;

-- ── employees ──
create policy employees_self_read on employees
  for select using (
    auth_user_id = auth.uid()
    or manager_id = current_employee_id()
    or has_role('hr')
  );

create policy employees_hr_write on employees
  for all using (has_role('hr')) with check (has_role('hr'));

-- ── onboarding_runs ──
create policy runs_read on onboarding_runs
  for select using (
    employee_id = current_employee_id()
    or manages(employee_id)
    or has_role('hr')
  );

create policy runs_hr_write on onboarding_runs
  for all using (has_role('hr')) with check (has_role('hr'));

-- ── onboarding_tasks ──
create policy tasks_read on onboarding_tasks
  for select using (
    exists (
      select 1 from onboarding_runs r
      where r.id = run_id
        and (r.employee_id = current_employee_id() or manages(r.employee_id))
    )
    or has_role('hr')
    or has_role('it')
  );

-- Feladatot a gazdája, a HR vagy az IT módosíthat. A belépő NEM zárhatja le
-- a saját hozzáférés-feladatát — az az IT dolga.
create policy tasks_write on onboarding_tasks
  for update using (
    has_role('hr')
    or has_role('it')
    or (
      owner = 'Manager'
      and exists (
        select 1 from onboarding_runs r
        where r.id = run_id and manages(r.employee_id)
      )
    )
  );

-- ── task_dependencies ──
create policy dependencies_read on task_dependencies
  for select using (
    exists (
      select 1 from onboarding_tasks t
      join onboarding_runs r on r.id = t.run_id
      where t.id = task_id
        and (r.employee_id = current_employee_id() or manages(r.employee_id))
    )
    or has_role('hr')
    or has_role('it')
  );

-- ── access_requests ──
create policy access_read on access_requests
  for select using (
    exists (
      select 1 from onboarding_runs r
      where r.id = run_id
        and (r.employee_id = current_employee_id() or manages(r.employee_id))
    )
    or has_role('hr')
    or has_role('it')
  );

-- Az állapotot KIZÁRÓLAG az IT írhatja — és a trigger akkor is megköveteli
-- a jóváhagyást. Két egymástól független kapu.
create policy access_it_write on access_requests
  for update using (has_role('it')) with check (has_role('it'));

-- ── approvals ──
-- Jóváhagyást csak az írhat, aki tényleg jogosult rá: a vezető a saját
-- beosztottjára, a HR, a biztonsági és a pénzügyi felelős a saját körére.
-- Aki nem fér hozzá, az nem tud jogot emelni magának.
create policy approvals_read on approvals
  for select using (
    exists (
      select 1 from access_requests ar
      join onboarding_runs r on r.id = ar.run_id
      where ar.id = access_request_id
        and (r.employee_id = current_employee_id() or manages(r.employee_id))
    )
    or has_role('hr')
    or has_role('it')
  );

create policy approvals_insert on approvals
  for insert with check (
    (
      approver_team = 'Manager'
      and exists (
        select 1 from access_requests ar
        join onboarding_runs r on r.id = ar.run_id
        where ar.id = access_request_id and manages(r.employee_id)
      )
    )
    or (approver_team = 'HR' and has_role('hr'))
    or (approver_team = 'IT' and has_role('it'))
    or (approver_team = 'Security' and has_role('security'))
    or (approver_team = 'Finance' and has_role('finance'))
  );

-- A meghozott döntés nem írható át. Ha változik a helyzet, új sor születik.
-- Enélkül a napló hazudhatna.
create policy approvals_no_update on approvals
  for update using (false);

create policy approvals_no_delete on approvals
  for delete using (false);

-- ── equipment ──
create policy equipment_read on equipment
  for select using (
    employee_id = current_employee_id()
    or manages(employee_id)
    or has_role('hr')
    or has_role('it')
  );

create policy equipment_write on equipment
  for all using (has_role('it')) with check (has_role('it'));

-- ── reminders ──
create policy reminders_read on reminders
  for select using (
    exists (
      select 1 from onboarding_runs r
      where r.id = run_id and (r.employee_id = current_employee_id() or manages(r.employee_id))
    )
    or has_role('hr')
  );

-- ── audit_logs ──
-- A napló CSAK OLVASHATÓ az alkalmazás felől: írni kizárólag a trigger tud
-- (SECURITY DEFINER nélkül, a tábla tulajdonosaként). Módosítani és törölni
-- senki nem tud — enélkül nem napló lenne, hanem jegyzet.
create policy audit_read on audit_logs
  for select using (has_role('hr') or has_role('security'));

create policy audit_no_write on audit_logs
  for insert with check (false);

create policy audit_no_update on audit_logs
  for update using (false);

create policy audit_no_delete on audit_logs
  for delete using (false);

-- ── offboarding_runs ──
create policy offboarding_read on offboarding_runs
  for select using (
    manages(employee_id) or has_role('hr') or has_role('it')
  );

create policy offboarding_write on offboarding_runs
  for all using (has_role('hr')) with check (has_role('hr'));

-- ── Törzsadat és tudásbázis ──
-- Ezeket minden bejelentkezett munkatárs olvashatja; a tudásbázisból csak a
-- JÓVÁHAGYOTT dokumentumok látszanak, mert az asszisztens is ezeket kapja.
create policy departments_read on departments for select using (auth.uid() is not null);
create policy roles_read on roles for select using (auth.uid() is not null);
create policy templates_read on role_templates for select using (auth.uid() is not null);

create policy knowledge_read on knowledge_documents
  for select using (auth.uid() is not null and approved = true);

create policy knowledge_write on knowledge_documents
  for all using (has_role('hr')) with check (has_role('hr'));
