-- 027 (M12): closing a shift is blocked while a table ticket is open or a room session is open (and not explicitly carried over).
-- The error text lists them: "close or cancel open accounts first: tables [3,5] rooms [غرفة 1]". Enforced here, the UI also pre-checks.
-- Rooms marked "نقل للوردية الجاية" (carried_over) are still allowed through, that is the existing hand-over feature.
-- Body copied from 017 (close_shift), only the open-accounts check changed. Safe to re-run.
create or replace function public.close_shift()
returns jsonb language plpgsql security definer set search_path = public as $$
declare sid smallint; rep jsonb; carry jsonb; tl text; rl text;
begin
  if not public.staff_can('shift') then raise exception 'not authorized' using errcode = '42501'; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1;
  if sid is null then raise exception 'no open shift'; end if;
  -- M12: a shift cannot close while any table ticket is open, or any room session is open and not explicitly carried over.
  select string_agg(table_no::text, ',' order by table_no) into tl from table_tabs where closed_at is null;
  select string_agg(r.name, ',' order by r.sort, r.id) into rl from room_sessions s join rooms r on r.id = s.room_id where s.ended_at is null and not s.carried_over;
  if tl is not null or rl is not null then
    raise exception 'close or cancel open accounts first: tables [%] rooms [%]', coalesce(tl, ''), coalesce(rl, '') using errcode = 'P0001';
  end if;
  select coalesce(jsonb_agg(session_accrual(s.id)), '[]'::jsonb) into carry from room_sessions s where s.ended_at is null;
  rep := (shift_totals(sid) - 'stock_counts') || jsonb_build_object('handed_over', carry);   -- stock counts stay admin-only
  update shifts set closed_at = now(), report = rep where id = sid;
  update room_sessions set carried_over = false where ended_at is null;
  return rep;
end $$;
revoke all on function public.close_shift() from public, anon;
grant execute on function public.close_shift() to authenticated;
