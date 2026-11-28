-- 034 (M21): pre-production security pass. Safe to re-run. Needs 002, 005, 007, 017.
-- (1) Staff-only reads: orders, session_audit and session_items were readable by ANY signed-in user (using true). If someone ever signs up
--     on the Supabase project (Auth signups must be OFF, see docs/MIGRATION.md) they would see customer orders and the audit trail. Now is_staff().
-- (2) create_order (callable by anon through the public REST API, so the /api/order rate limit does not protect it): size limits and a global
--     flood limit (default 120 new orders per minute, change the constant below if the venue is busier).
-- (3) Function EXECUTE: revoke from PUBLIC and anon on every function in schema public except the five that customers legitimately call
--     (create_order, get_order_status, set_order_status, attach_order_to_room, attach_order_to_table). New functions that someone forgets to
--     revoke are caught the next time this block runs; run it again after adding functions.

drop policy if exists "orders staff read" on public.orders;
create policy "orders staff read" on public.orders for select to authenticated using (public.is_staff());
drop policy if exists "audit read" on public.session_audit;
create policy "audit read" on public.session_audit for select to authenticated using (public.is_staff());
drop policy if exists "session_items read" on public.session_items;
create policy "session_items read" on public.session_items for select to authenticated using (public.is_staff());

create or replace function public.create_order(p_id uuid, p_edit_key text, p_summary jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_id is null then raise exception 'bad id'; end if;
  if p_edit_key is null or char_length(p_edit_key) < 12 or char_length(p_edit_key) > 64 then raise exception 'weak key'; end if;
  if octet_length(coalesce(p_summary, '{}'::jsonb)::text) > 8000 then raise exception 'order too large'; end if;
  if (select count(*) from public.orders where created_at > now() - interval '1 minute') >= 120 then raise exception 'busy, try again' using errcode = '53400'; end if;
  insert into public.orders (id, edit_key, summary) values (p_id, p_edit_key, coalesce(p_summary, '{}'));
end $$;
revoke all on function public.create_order(uuid, text, jsonb) from public;
grant execute on function public.create_order(uuid, text, jsonb) to anon, authenticated;

do $$
declare r record;
  keep text[] := array['create_order', 'get_order_status', 'set_order_status', 'attach_order_to_room', 'attach_order_to_table'];
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' and not (p.proname = any (keep)) loop
    execute format('revoke execute on function %s from public, anon', r.sig);
  end loop;
end $$;

-- (4) Cashiers add room items only through add_session_item (checks the open session, the permission and the op id). A direct INSERT through the
--     REST API could add items to a CLOSED session or skip those checks. The app never inserts directly (verified by grep), so the policy goes.
drop policy if exists "session_items add" on public.session_items;
