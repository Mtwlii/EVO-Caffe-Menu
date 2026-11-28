-- 030 (M15): cancel a running room session WITHOUT payment (the old software's "Ignore"). Reason is mandatory.
-- The session is ended with amount 0, flagged cancelled with the reason, and logged. It counts as closed for the
-- shift-close guard (027), never as a sale. Needs the cashier `close` permission. Safe to re-run.
alter table public.room_sessions add column if not exists cancelled boolean not null default false;
alter table public.room_sessions add column if not exists cancel_reason text;

create or replace function public.cancel_room_session(p_session_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare s record; r text := left(btrim(coalesce(p_reason, '')), 120); lost int;
begin
  if not public.staff_can('close') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(r) < 2 then raise exception 'reason required'; end if;
  select * into s from room_sessions where id = p_session_id and ended_at is null;
  if s.id is null then raise exception 'session not open'; end if;
  select coalesce(sum(price * qty), 0)::int into lost from session_items where session_id = p_session_id and voided_at is null;
  update room_session_segments set ended_at = now() where session_id = p_session_id and ended_at is null;
  update room_sessions set ended_at = now(), time_amount = 0, items_amount = 0, discount_amount = 0, service_amount = 0, amount = 0,
         cancelled = true, cancel_reason = r, closed_by = coalesce(auth.jwt()->>'email', 'staff'),
         shift_id = (select id from shifts where closed_at is null order by id desc limit 1)
   where id = p_session_id;
  perform public.ops_log('room_cancel', jsonb_build_object('room', s.room_id, 'session', p_session_id, 'reason', r, 'unpaid_items', lost));
end $$;
revoke all on function public.cancel_room_session(uuid, text) from public, anon;
grant execute on function public.cancel_room_session(uuid, text) to authenticated;
