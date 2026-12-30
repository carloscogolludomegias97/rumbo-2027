-- Rumbo 2027 · Esquema base
-- Convención: toda fila de negocio pertenece a un hogar (household_id), tiene
-- autor (created_by) y visibilidad ('personal' | 'shared').

create schema if not exists private;

create type public.visibility as enum ('personal', 'shared');
create type public.project as enum ('general', 'casa', 'boda');
create type public.task_status as enum ('todo', 'doing', 'done');
create type public.priority as enum ('low', 'medium', 'high', 'urgent');
create type public.money_kind as enum ('income', 'expense');
create type public.split_mode as enum ('equal', 'proportional');
create type public.frequency as enum ('weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly');
create type public.mortgage_type as enum ('fixed', 'mixed', 'variable');

-- ───────────────────────── Personas y hogar ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nuestro hogar' check (char_length(name) between 1 and 60),
  split_mode public.split_mode not null default 'equal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  -- Una persona pertenece a un único hogar.
  user_id uuid primary key references public.profiles (id) on delete cascade,
  monthly_income numeric(12, 2) not null default 0 check (monthly_income >= 0),
  joined_at timestamptz not null default now()
);
create index on public.household_members (household_id);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create function private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;
grant usage on schema private to authenticated, service_role;
revoke all on function private.my_household() from public;
grant execute on function private.my_household() to authenticated, service_role;

-- ───────────────────────── Tareas y calendario ─────────────────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'personal',
  title text not null check (char_length(title) between 1 and 300),
  notes text,
  project public.project not null default 'general',
  status public.task_status not null default 'todo',
  priority public.priority not null default 'medium',
  -- null = ambos
  assignee_id uuid references public.profiles (id) on delete set null,
  due_date date,
  due_time time,
  remind_days int check (remind_days between 0 and 60),
  tags text[] not null default '{}',
  -- Fase de la compra (casa) o hito (boda): 'reserva', '12m', …
  phase text,
  position double precision not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'personal',
  title text not null check (char_length(title) between 1 and 500),
  description text,
  location text,
  project public.project not null default 'general',
  priority public.priority not null default 'medium',
  assignee_id uuid references public.profiles (id) on delete set null,
  tags text[] not null default '{}',
  -- En eventos de día completo, inicio = 00:00 y fin = 00:00 del día siguiente
  -- al último (fin exclusivo), ambos en Europe/Madrid.
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  -- RRULE sin prefijo (p. ej. 'FREQ=WEEKLY;BYDAY=MO') y ocurrencias excluidas.
  rrule text,
  exdates timestamptz[] not null default '{}',
  -- Cuenta externa de la que se importó (null = creado en la app).
  origin_account_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);

create table public.calendar_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('google', 'apple')),
  label text not null,
  calendar_id text not null,
  calendar_name text not null default 'Calendario',
  default_visibility public.visibility not null default 'personal',
  push_shared boolean not null default true,
  sync_token text,
  status text not null default 'ok' check (status in ('ok', 'syncing', 'error', 'reauth')),
  last_error text,
  last_synced_at timestamptz,
  sync_started_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider, label)
);
alter table public.events
  add constraint events_origin_account_fk foreign key (origin_account_id)
  references public.calendar_accounts (id) on delete set null;

-- Secretos cifrados (AES-256-GCM en el servidor). Sin políticas: sólo service_role.
create table public.calendar_credentials (
  account_id uuid primary key references public.calendar_accounts (id) on delete cascade,
  ciphertext text not null,
  updated_at timestamptz not null default now()
);

create table public.event_links (
  account_id uuid not null references public.calendar_accounts (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  external_id text not null,
  etag text,
  -- events.updated_at en la última sincronización: si difiere, hay cambios locales.
  local_version timestamptz not null,
  primary key (account_id, event_id),
  unique (account_id, external_id)
);
create index on public.event_links (event_id);

create table public.event_deletions (
  account_id uuid not null references public.calendar_accounts (id) on delete cascade,
  external_id text not null,
  etag text,
  created_at timestamptz not null default now(),
  primary key (account_id, external_id)
);

create table public.sync_log (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.calendar_accounts (id) on delete cascade,
  kind text not null check (kind in ('conflict', 'error', 'summary')),
  event_title text,
  detail text not null,
  created_at timestamptz not null default now()
);
create index on public.sync_log (account_id, created_at desc);

create table public.calendar_feeds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

-- ───────────────────────── Finanzas ─────────────────────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind public.money_kind not null default 'expense',
  icon text not null default 'tag',
  color_slot int not null default 1 check (color_slot between 1 and 8),
  -- Palabras clave para auto-categorizar extractos bancarios.
  keywords text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, kind, name)
);

create table public.recurring (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'personal',
  name text not null check (char_length(name) between 1 and 120),
  kind public.money_kind not null default 'expense',
  amount numeric(12, 2) not null check (amount > 0),
  category_id uuid references public.categories (id) on delete set null,
  paid_by uuid references public.profiles (id) on delete set null,
  frequency public.frequency not null default 'monthly',
  -- Fecha ancla: los cargos se calculan a partir de ella.
  start_date date not null,
  end_date date,
  is_subscription boolean not null default false,
  auto_create boolean not null default true,
  -- Último día procesado por el cron: un movimiento borrado a mano no reaparece.
  materialized_until date not null default (current_date - 1),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'personal',
  kind public.money_kind not null default 'expense',
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  description text not null check (char_length(description) between 1 and 300),
  notes text,
  category_id uuid references public.categories (id) on delete set null,
  paid_by uuid references public.profiles (id) on delete set null,
  -- null = usa el reparto por defecto del hogar
  split public.split_mode,
  source text not null default 'manual' check (source in ('manual', 'import', 'recurring')),
  import_hash text,
  recurring_id uuid references public.recurring (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (created_by, import_hash),
  unique (recurring_id, date)
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  category_id uuid not null references public.categories (id) on delete cascade,
  monthly_amount numeric(12, 2) not null check (monthly_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pagos entre los dos para saldar cuentas compartidas.
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  date date not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_user <> to_user)
);

-- Saldos para el patrimonio (las deudas son balance negativo).
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'personal',
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'account' check (kind in ('account', 'savings', 'investment', 'property', 'debt')),
  balance numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Casa ─────────────────────────
create table public.house_projects (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null unique default private.my_household() references public.households (id) on delete cascade,
  name text not null default 'Nuestra casa',
  target_date date not null default '2027-12-15',
  price numeric(12, 2) not null default 300000 check (price >= 0),
  region text not null default 'madrid',
  down_payment_pct numeric(6, 3) not null default 20 check (down_payment_pct between 0 and 100),
  vat_pct numeric(6, 3) not null default 10 check (vat_pct between 0 and 100),
  ajd_pct numeric(6, 3) not null default 0.75 check (ajd_pct between 0 and 100),
  notary numeric(12, 2) not null default 900 check (notary >= 0),
  registry numeric(12, 2) not null default 500 check (registry >= 0),
  agency numeric(12, 2) not null default 400 check (agency >= 0),
  appraisal numeric(12, 2) not null default 400 check (appraisal >= 0),
  furnishing numeric(12, 2) not null default 15000 check (furnishing >= 0),
  contingency numeric(12, 2) not null default 5000 check (contingency >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.house_contributions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  -- null = aportación conjunta
  contributed_by uuid references public.profiles (id) on delete set null,
  amount numeric(12, 2) not null check (amount <> 0),
  date date not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.house_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  concept text not null check (char_length(concept) between 1 and 200),
  -- Importe total abonado a la promotora, IVA incluido.
  amount numeric(12, 2) not null check (amount > 0),
  due_date date not null,
  paid_date date,
  receipt_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mortgage_offers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  bank text not null check (char_length(bank) between 1 and 80),
  type public.mortgage_type not null default 'fixed',
  principal numeric(12, 2) not null check (principal > 0),
  term_years int not null check (term_years between 1 and 40),
  -- Tipos SIN bonificar. fixed_rate: tramo fijo; fixed_years: su duración (mixta/variable).
  fixed_rate numeric(6, 3) not null default 0 check (fixed_rate between 0 and 25),
  fixed_years numeric(4, 1) not null default 0 check (fixed_years between 0 and 40),
  spread numeric(6, 3) not null default 0 check (spread between -5 and 25),
  euribor numeric(6, 3) not null default 2.2 check (euribor between -5 and 25),
  -- [{ "name": "Nómina", "reduction": 0.5, "annualCost": 0, "enabled": true }]
  bonuses jsonb not null default '[]',
  opening_fee_pct numeric(6, 3) not null default 0 check (opening_fee_pct between 0 and 10),
  upfront_costs numeric(12, 2) not null default 0 check (upfront_costs >= 0),
  is_favorite boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.snags (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  room text not null default 'General',
  description text not null check (char_length(description) between 1 and 500),
  severity public.priority not null default 'medium',
  status text not null default 'open' check (status in ('open', 'reported', 'fixed')),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Boda ─────────────────────────
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null unique default private.my_household() references public.households (id) on delete cascade,
  date date not null default '2028-06-17',
  venue text,
  guests int not null default 100 check (guests between 0 and 5000),
  budget_total numeric(12, 2) not null default 30000 check (budget_total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wedding_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  category text not null,
  name text not null check (char_length(name) between 1 and 120),
  vendor text,
  contact_email text,
  contact_phone text,
  website text,
  status text not null default 'idea' check (status in ('idea', 'contacted', 'quoted', 'booked', 'discarded')),
  budgeted numeric(12, 2) not null default 0 check (budgeted >= 0),
  contracted numeric(12, 2) not null default 0 check (contracted >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wedding_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household() references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  visibility public.visibility not null default 'shared',
  item_id uuid not null references public.wedding_items (id) on delete cascade,
  concept text not null check (char_length(concept) between 1 and 200),
  amount numeric(12, 2) not null check (amount > 0),
  due_date date not null,
  paid_date date,
  remind_days int not null default 7 check (remind_days between 0 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Notificaciones ─────────────────────────
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

create table public.notification_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  tasks boolean not null default true,
  wedding_payments boolean not null default true,
  house_payments boolean not null default true,
  recurring boolean not null default true,
  -- Antelación por defecto en días.
  lead_days int not null default 3 check (lead_days between 0 and 60),
  updated_at timestamptz not null default now()
);

create table public.notification_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Índices de acceso habituales
create index on public.tasks (household_id, due_date);
create index on public.events (household_id, starts_at);
create index on public.transactions (household_id, date desc);
create index on public.recurring (household_id);
create index on public.budgets (household_id);
create index on public.house_contributions (household_id);
create index on public.house_payments (household_id, due_date);
create index on public.mortgage_offers (household_id);
create index on public.wedding_items (household_id);
create index on public.wedding_payments (household_id, due_date);
create index on public.wedding_payments (item_id);
