-- 026 (M11): manual "add" line on a customer's account (room session or table ticket) with a mandatory reason.
-- Stored as a normal item named "إضافة: <reason>" (so it prints on the receipt, flows into the sale and the reports)
-- plus charge_reason on the row, and an ops_audit entry. Cashiers need the add_items permission. Safe to re-run.
alter table public.session_items add column if not exists charge_reason text;
alter table public.table_tab_items add column if not exists charge_reason text;

create or replace function public.add_session_charge(p_session uuid, p_amount int, p_reason text) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint; r text := left(btrim(coalesce(p_reason, '')), 50);
begin
  if not public.staff_can('add_items') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(r) < 2 then raise exception 'reason required'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 2000 then raise exception 'amount 1 to 2000'; end if;
  if not exists (select 1 from room_sessions where id = p_session and ended_at is null) then raise exception 'session closed'; end if;
  insert into session_items (session_id, name, price, qty, source, charge_reason)
    values (p_session, left('إضافة: ' || r, 60), p_amount, 1, 'manual', r) returning id into nid;
  perform public.ops_log('manual_charge', jsonb_build_object('session', p_session, 'amount', p_amount, 'reason', r));
  return nid;
end $$;
revoke all on function public.add_session_charge(uuid, int, text) from public, anon;
grant execute on function public.add_session_charge(uuid, int, text) to authenticated;

create or replace function public.add_table_charge(p_tab uuid, p_amount int, p_reason text) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint; r text := left(btrim(coalesce(p_reason, '')), 50);
begin
  if not public.staff_can('add_items') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(r) < 2 then raise exception 'reason required'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 2000 then raise exception 'amount 1 to 2000'; end if;
  if not exists (select 1 from table_tabs where id = p_tab and closed_at is null) then raise exception 'table not open'; end if;
  insert into table_tab_items (tab_id, name, price, qty, charge_reason)
    values (p_tab, left('إضافة: ' || r, 60), p_amount, 1, r) returning id into nid;
  perform public.ops_log('manual_charge', jsonb_build_object('tab', p_tab, 'amount', p_amount, 'reason', r));
  return nid;
end $$;
revoke all on function public.add_table_charge(uuid, int, text) from public, anon;
grant execute on function public.add_table_charge(uuid, int, text) to authenticated;
