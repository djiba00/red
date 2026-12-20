-- Les fonctions d'autorisation ne doivent pas être appelables via l'API REST :
-- elles passent dans un schéma « private » non exposé.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.current_role_is(public.user_role[]) set schema private;
alter function public.pro_can_see(uuid) set schema private;

create or replace function private.pro_can_see(subject uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select private.current_role_is(array['professional', 'admin']::public.user_role[]) and exists (
    select 1 from public.validation_requests v
    where v.user_id = subject and (v.state = 'pending' or v.professional_id = (select auth.uid()))
  );
$$;

create or replace function public.protect_role() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not private.current_role_is(array['admin']::public.user_role[]) then
    raise exception 'Changement de rôle non autorisé';
  end if;
  return new;
end;
$$;
