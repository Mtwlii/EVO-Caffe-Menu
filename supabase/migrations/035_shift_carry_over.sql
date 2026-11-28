-- 035 (M22): carry open room sessions to the next shift AS PART OF closing the shift (owner msg 30076211).
-- close_shift(p_carry boolean default false):
--   p_carry = false : same as 027 (refuses while a table ticket or an uncarried room session is open).
--   p_carry = true  : every open room session is marked carried (audit row 'shift_carry' per session), then the shift closes.
--                     Table tickets still block (not part of this request).
-- Accounting: revenue and the discount/service of a carried session are counted in the shift where it FINISHES (shift_id is set at close).
-- The session's deposit stays in the shift that received it (deposit_shift_id) and is subtracted from the finishing shift's collected_at_close,
-- so cash is never counted twice. Rates: segments store their own frozen rate (031), so a rate edit between shifts does not reprice the old part.
-- The closing shift's report lists the sessions it handed over (running total at that moment, deposit, paused flag); the finishing shift's report
-- gets carried_in (how many sessions it finished that started earlier, and their total).
-- Permission: needs staff_can('shift'); p_carry also needs staff_can('carry_over') (admin can switch it off per cashier; default ON).
-- Safe to re-run.
alter table public.room_sessions add column if not exists carried_from_shift smallint references public.shifts(id);
alter table public.room_sessions add column if not exists carry_count smallint not null default 0;

drop function if exists public.close_shift();
create or replace function public.close_shift(p_carry boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare sid smallint; rep jsonb; carry jsonb; tl text; rl text; cin jsonb; r record;
begin
  if not public.staff_can('shift') then raise exception 'not authorized' using errcode = '42501'; end if;
  if coalesce(p_carry, false) and not public.staff_can('carry_over') then raise exception 'not authorized' using errcode = '42501'; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1 for update;
  if sid is null then raise exception 'no open shift'; end if;
  select string_agg(table_no::text, ',' order by table_no) into tl from table_tabs where closed_at is null;
  if tl is not null then
    select string_agg(r2.name, ',' order by r2.sort, r2.id) into rl from room_sessions s join rooms r2 on r2.id = s.room_id where s.ended_at is null and not s.carried_over;
    raise exception 'close or cancel open accounts first: tables [%] rooms [%]', coalesce(tl, ''), coalesce(rl, '') using errcode = 'P0001';
  end if;
  if coalesce(p_carry, false) then
    update room_sessions set carried_over = true where ended_at is null and not carried_over;   -- trigger writes the 'carry_over' audit row
  end if;
  select string_agg(r2.name, ',' order by r2.sort, r2.id) into rl from room_sessions s join rooms r2 on r2.id = s.room_id where s.ended_at is null and not s.carried_over;
  if rl is not null then
    raise exception 'close or cancel open accounts first: tables [] rooms [%]', rl using errcode = 'P0001';
  end if;
  select coalesce(jsonb_agg(public.session_accrual(s.id) || jsonb_build_object('subtotal', public.session_total_now(s.id), 'deposit', s.deposit_amount, 'paused', s.paused_at is not null, 'session_id', s.id) order by s.id), '[]'::jsonb)
    into carry from room_sessions s where s.ended_at is null;
  select jsonb_build_object('count', count(*), 'total', coalesce(sum(amount), 0)) into cin
    from room_sessions where ended_at is not null and shift_id = sid and carried_from_shift is not null;
  rep := (shift_totals(sid) - 'stock_counts') || jsonb_build_object('handed_over', carry, 'carried_in', cin);
  for r in select id, deposit_amount, paused_at from room_sessions where ended_at is null loop
    perform public.audit_log(r.id, 'shift_carry', jsonb_build_object('from_shift', sid, 'accrued', public.session_total_now(r.id), 'deposit', r.deposit_amount));
  end loop;
  update room_sessions set carried_over = false, carried_from_shift = coalesce(carried_from_shift, sid), carry_count = carry_count + 1 where ended_at is null;
  update shifts set closed_at = now(), report = rep where id = sid;
  return rep;
end $$;
revoke all on function public.close_shift(boolean) from public, anon;
grant execute on function public.close_shift(boolean) to authenticated;
