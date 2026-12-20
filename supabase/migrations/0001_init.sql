-- Yaram — schéma initial (Supabase / PostgreSQL)
-- Les données de santé sont isolées dans health_profiles et protégées par RLS.

create type user_role as enum ('member', 'professional', 'admin');
create type triage_status as enum ('auto', 'caution', 'validation_required', 'medical_first');
create type validation_state as enum ('pending', 'approved', 'rejected');

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role user_role not null default 'member',
  country text,
  locale text not null default 'fr',
  plan text not null default 'free',
  created_at timestamptz not null default now()
);

-- Bilan physique, objectifs, habitudes (non médical)
create table assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  age int not null check (age between 10 and 110),
  sex text not null check (sex in ('female', 'male')),
  height_cm numeric not null check (height_cm between 100 and 250),
  weight_kg numeric not null check (weight_kg between 25 and 350),
  waist_cm numeric,
  goal text not null,
  target_weight_kg numeric,
  activity_level text not null,
  sport_level text not null,
  sessions_per_week int not null default 3,
  cuisine_region text not null,
  diet text[] not null default '{}',
  refused_foods text[] not null default '{}',
  sleep_hours numeric,
  created_at timestamptz not null default now()
);

-- Données de santé : consentement explicite obligatoire
create table health_profiles (
  user_id uuid primary key references profiles (id) on delete cascade,
  consent_given_at timestamptz not null,
  conditions text[] not null default '{}',
  allergies text[] not null default '{}',
  injuries text[] not null default '{}',
  medications text,
  updated_at timestamptz not null default now()
);

-- Décisions du moteur de triage, journalisées pour audit
create table triage_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  assessment_id uuid not null references assessments (id) on delete cascade,
  status triage_status not null,
  rules_version text not null,
  reasons jsonb not null,
  created_at timestamptz not null default now()
);

create table validation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  triage_id uuid not null references triage_decisions (id),
  professional_id uuid references profiles (id),
  state validation_state not null default 'pending',
  note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric not null,
  waist_cm numeric,
  unique (user_id, logged_on)
);

create table foods (
  id text primary key,
  name text not null,
  regions text[] not null,
  meal_slots text[] not null,
  kcal_per_100g numeric not null,
  protein_per_100g numeric not null,
  carbs_per_100g numeric not null,
  fat_per_100g numeric not null,
  allergens text[] not null default '{}',
  tags text[] not null default '{}',
  validated_by uuid references profiles (id),
  validated_at timestamptz
);

-- Accès professionnel journalisé
create table access_logs (
  id bigint generated always as identity primary key,
  actor_id uuid not null references profiles (id),
  subject_id uuid not null references profiles (id),
  action text not null,
  created_at timestamptz not null default now()
);

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table assessments enable row level security;
alter table health_profiles enable row level security;
alter table triage_decisions enable row level security;
alter table validation_requests enable row level security;
alter table weight_logs enable row level security;
alter table foods enable row level security;
alter table access_logs enable row level security;

create function is_professional() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('professional', 'admin'));
$$;

-- Un professionnel ne voit que les membres ayant une demande de validation ouverte ou qui lui est attribuée
create function pro_can_see(subject uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select is_professional() and exists (
    select 1 from validation_requests v
    where v.user_id = subject and (v.state = 'pending' or v.professional_id = auth.uid())
  );
$$;

create policy own_profile on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy pro_read_profile on profiles for select using (pro_can_see(id));

create policy own_assessments on assessments for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pro_read_assessments on assessments for select using (pro_can_see(user_id));

create policy own_health on health_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pro_read_health on health_profiles for select using (pro_can_see(user_id));

create policy own_triage on triage_decisions for select using (user_id = auth.uid());
create policy pro_read_triage on triage_decisions for select using (pro_can_see(user_id));

create policy own_validation on validation_requests for select using (user_id = auth.uid());
create policy pro_handle_validation on validation_requests for all using (is_professional()) with check (is_professional());

create policy own_weights on weight_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy read_foods on foods for select using (true);

create policy pro_write_logs on access_logs for insert with check (actor_id = auth.uid() and is_professional());
create policy admin_read_logs on access_logs for select using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);
