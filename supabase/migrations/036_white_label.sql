-- 036 (M23): white-label support.
--  * bootstrap_admin(email): creates (or re-activates) the FIRST admin for a project. Migrations 006/007 no longer hard-code an admin email.
--    Run it ONCE from the Supabase SQL editor (postgres role), after creating the same user in Authentication > Users:
--        select public.bootstrap_admin('owner@example.com');
--    EXECUTE is revoked from anon and authenticated, so nobody can call it through the API (no "claim admin" race on a new project).
--  * Public settings keys used by the white-label UI live inside app_settings.config (no schema change): contact, cover_url, locale.
-- Safe to re-run.
create or replace function public.bootstrap_admin(p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare em text := lower(btrim(coalesce(p_email, '')));
begin
  if em !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'not a valid email: %', p_email; end if;
  insert into staff_emails (email, role, active) values (em, 'admin', true)
  on conflict (email) do update set role = 'admin', active = true;
  return 'admin ready: ' || em || ' (the same email must exist in Authentication > Users)';
end $$;
revoke all on function public.bootstrap_admin(text) from public, anon, authenticated;
