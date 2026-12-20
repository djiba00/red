-- Yaram — schéma initial (Supabase / PostgreSQL)
-- Principes :
--  * chaque membre ne lit et n'écrit que ses propres données (RLS) ;
--  * les données de santé sont isolées et ne peuvent exister sans consentement ;
--  * un membre ne peut ni changer son rôle ni valider lui-même un programme ;
--  * un professionnel ne voit que les membres qui ont demandé une validation.

create type public.user_role as enum ('member', 'professional', 'admin');
create type public.triage_status as enum ('auto', 'caution', 'validation_required', 'medical_first');
create type public.validation_state as enum ('pending', 'approved', 'rejected');

-- ---------- Comptes ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role public.user_role not null default 'member',
  created_at timestamptz not null default now()
);

-- ---------- Bilan (non médical) : un bilan courant par membre ----------
create table public.assessments (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  age int not null check (age between 10 and 110),
  sex text not null check (sex in ('female', 'male')),
  height_cm numeric not null check (height_cm between 100 and 250),
  weight_kg numeric not null check (weight_kg between 25 and 350),
  waist_cm numeric check (waist_cm between 40 and 250),
  goal text not null check (goal in ('lose', 'gain', 'muscle', 'endurance', 'performance', 'maintain', 'eat_better')),
  target_weight_kg numeric check (target_weight_kg between 25 and 350),
  activity text not null check (activity in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  sport_level text not null check (sport_level in ('none', 'beginner', 'intermediate', 'advanced', 'elite')),
  sessions_per_week int not null check (sessions_per_week between 1 and 6),
  session_minutes int not null check (session_minutes between 20 and 90),
  equipment text not null check (equipment in ('none', 'dumbbells', 'gym')),
  region text not null,
  diets text[] not null default '{}',
  refused_foods text[] not null default '{}',
  meals_per_day int not null check (meals_per_day between 3 and 5),
  sleep_hours numeric not null check (sleep_hours between 0 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Santé : aucune donnée sans consentement ----------
create table public.health_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  consent_given_at timestamptz,
  conditions text[] not null default '{}',
  allergies text[] not null default '{}',
  injuries text[] not null default '{}',
  medications text not null default '',
  updated_at timestamptz not null default now(),
  constraint health_requires_consent check (
    consent_given_at is not null
    or (conditions = '{}' and allergies = '{}' and injuries = '{}' and medications = '')
  )
);

create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric not null check (weight_kg between 25 and 350),
  unique (user_id, logged_on)
);

-- ---------- Validation professionnelle ----------
create table public.validation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  triage_status public.triage_status not null,
  rules_version text not null,
  reasons jsonb not null default '[]',
  state public.validation_state not null default 'pending',
  professional_id uuid references public.profiles (id) on delete set null,
  professional_name text,
  note text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index validation_requests_user_idx on public.validation_requests (user_id, created_at desc);
create index validation_requests_pro_idx on public.validation_requests (professional_id);
create index validation_requests_pending_idx on public.validation_requests (state) where state = 'pending';

-- Journal des consultations de dossiers par les professionnels
create table public.access_logs (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);
create index access_logs_actor_idx on public.access_logs (actor_id);
create index access_logs_subject_idx on public.access_logs (subject_id);

-- ---------- Fonctions d'autorisation ----------
create function public.current_role_is(roles public.user_role[]) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = any (roles));
$$;

create function public.pro_can_see(subject uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select public.current_role_is(array['professional', 'admin']::public.user_role[]) and exists (
    select 1 from public.validation_requests v
    where v.user_id = subject and (v.state = 'pending' or v.professional_id = (select auth.uid()))
  );
$$;

revoke execute on function public.current_role_is(public.user_role[]) from public, anon;
revoke execute on function public.pro_can_see(uuid) from public, anon;
grant execute on function public.current_role_is(public.user_role[]) to authenticated;
grant execute on function public.pro_can_see(uuid) to authenticated;

-- Création automatique du compte à l'inscription
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seul un administrateur peut changer un rôle (ou la console / service_role)
create function public.protect_role() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not public.current_role_is(array['admin']::public.user_role[]) then
    raise exception 'Changement de rôle non autorisé';
  end if;
  return new;
end;
$$;
revoke execute on function public.protect_role() from public, anon, authenticated;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_role();

-- Une décision ne peut être prise que par le professionnel connecté, et une seule fois
create function public.stamp_decision() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if old.state <> 'pending' then
    raise exception 'Demande déjà traitée';
  end if;
  if new.user_id <> old.user_id or new.triage_status <> old.triage_status
     or new.reasons <> old.reasons or new.rules_version <> old.rules_version then
    raise exception 'Seule la décision peut être modifiée';
  end if;
  new.professional_id := (select auth.uid());
  new.professional_name := (select display_name from public.profiles where id = (select auth.uid()));
  new.decided_at := now();
  return new;
end;
$$;
revoke execute on function public.stamp_decision() from public, anon, authenticated;

create trigger validation_stamp_decision
  before update on public.validation_requests
  for each row execute function public.stamp_decision();

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.assessments enable row level security;
alter table public.health_profiles enable row level security;
alter table public.weight_logs enable row level security;
alter table public.validation_requests enable row level security;
alter table public.access_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.pro_can_see(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy assessments_select on public.assessments for select to authenticated
  using (user_id = (select auth.uid()) or public.pro_can_see(user_id));
create policy assessments_insert on public.assessments for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy assessments_update on public.assessments for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy assessments_delete on public.assessments for delete to authenticated
  using (user_id = (select auth.uid()));

create policy health_select on public.health_profiles for select to authenticated
  using (user_id = (select auth.uid()) or public.pro_can_see(user_id));
create policy health_insert on public.health_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy health_update on public.health_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy health_delete on public.health_profiles for delete to authenticated
  using (user_id = (select auth.uid()));

create policy weights_select on public.weight_logs for select to authenticated
  using (user_id = (select auth.uid()) or public.pro_can_see(user_id));
create policy weights_insert on public.weight_logs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy weights_update on public.weight_logs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy weights_delete on public.weight_logs for delete to authenticated
  using (user_id = (select auth.uid()));

-- Le membre crée une demande « en attente » ; seul un professionnel la tranche
create policy validation_select on public.validation_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or (public.current_role_is(array['professional', 'admin']::public.user_role[])
        and (state = 'pending' or professional_id = (select auth.uid())))
  );
create policy validation_insert on public.validation_requests for insert to authenticated
  with check (
    user_id = (select auth.uid()) and state = 'pending'
    and professional_id is null and decided_at is null and note = ''
  );
create policy validation_decide on public.validation_requests for update to authenticated
  using (state = 'pending' and user_id <> (select auth.uid())
         and public.current_role_is(array['professional', 'admin']::public.user_role[]))
  with check (state in ('approved', 'rejected'));

create policy access_logs_insert on public.access_logs for insert to authenticated
  with check (actor_id = (select auth.uid()) and public.pro_can_see(subject_id));
create policy access_logs_select on public.access_logs for select to authenticated
  using (public.current_role_is(array['admin']::public.user_role[]) or subject_id = (select auth.uid()));
