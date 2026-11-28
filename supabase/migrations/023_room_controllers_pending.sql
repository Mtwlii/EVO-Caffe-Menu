-- 023 (M9, owner decision 29742968): a room opened by a customer order must not pick the
-- controller count by itself. It opens with the least-assuming setting (2 controllers, the
-- cheapest tier) and is flagged pending_controllers until the cashier confirms فردي/زوجي on
-- the room card. Confirming 4 reprices the running segment from its start, so the customer is
-- not billed the cheaper rate for time they played with 4.
-- Safe to re-run.

alter table public.room_sessions add column if not exists pending_controllers boolean not null default false;

-- the cashier's confirmation (also used to correct a wrong tier right after an order opened the room)
create or replace function public.confirm_session_controllers(p_session_id uuid, p_controllers smallint)
returns void language plpgsql security definer set search_path = public as $$
declare prev smallint;
begin
  if not public.staff_can('tier') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_controllers not in (2, 4) then raise exception 'controllers must be 2 or 4'; end if;
  if not exists (select 1 from room_sessions where id = p_session_id and ended_at is null) then
    raise exception 'session not open';
  end if;
  select controllers into prev from room_session_segments
    where session_id = p_session_id and ended_at is null order by started_at limit 1;
  if prev is null then raise exception 'no running segment'; end if;
  -- one running segment -> repricing it from the start is exact (the customer was on that tier all along)
  update room_session_segments set controllers = p_controllers
    where session_id = p_session_id and ended_at is null;
  update room_sessions set pending_controllers = false where id = p_session_id;
  perform public.ops_log('session_controllers_confirm', jsonb_build_object('session', p_session_id, 'from', prev, 'to', p_controllers));
end $$;
revoke all on function public.confirm_session_controllers(uuid, smallint) from public, anon;
grant execute on function public.confirm_session_controllers(uuid, smallint) to authenticated;

-- switching the tier mid-session also settles the pending question
create or replace function public.switch_session_controllers(p_session_id uuid, p_controllers smallint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_controllers not in (2, 4) then raise exception 'controllers must be 2 or 4'; end if;
  if not exists (select 1 from room_sessions where id = p_session_id and ended_at is null) then
    raise exception 'session not open';
  end if;
  update room_session_segments set ended_at = now()
    where session_id = p_session_id and ended_at is null;
  insert into room_session_segments (session_id, controllers) values (p_session_id, p_controllers);
  update room_sessions set pending_controllers = false where id = p_session_id;
end $$;
revoke all on function public.switch_session_controllers(uuid, smallint) from public, anon;
grant execute on function public.switch_session_controllers(uuid, smallint) to authenticated;

-- an app order opens the room with 2 controllers and flags it; the cashier decides on the card
create or replace function public.attach_order_to_room(p_code text, p_items jsonb, p_order_id uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare sid uuid; rid smallint; opened boolean := false; auto boolean; n int;
begin
  if p_secret is null or not exists (
       select 1 from app_secrets
        where name = 'room_attach' and hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select count(*) into n from jsonb_array_elements(coalesce(p_items, '[]'::jsonb));
  if n < 1 or n > 40 then raise exception 'items 1 to 40'; end if;
  select coalesce((select (value->>'auto_open_from_orders')::boolean from app_settings where key = 'config'), true) into auto;
  select s.id into sid
    from room_sessions s join rooms r on r.id = s.room_id
   where s.ended_at is null and r.active and r.code = trim(p_code)
   limit 1;
  if sid is null then
    if not auto then return jsonb_build_object('attached', false, 'reason', 'closed'); end if;
    select id into rid from rooms where active and code = trim(p_code) limit 1;
    if rid is null then return jsonb_build_object('attached', false, 'reason', 'room'); end if;
    begin
      sid := public.start_room_session(rid, 2::smallint);   -- least-assuming tier, NOT a decision
      update room_sessions set pending_controllers = true where id = sid;
      opened := true;
    exception when others then
      select s.id into sid from room_sessions s where s.room_id = rid and s.ended_at is null limit 1;
    end;
    if sid is null then return jsonb_build_object('attached', false, 'reason', 'room'); end if;
    if opened then perform public.ops_log('room_open_app', jsonb_build_object('room', rid, 'pending_controllers', true)); end if;
  end if;
  insert into session_items (session_id, name, price, qty, source, order_id)
    select sid,
           left(coalesce(it->>'name', ''), 60),
           least(greatest((it->>'price')::int, 0), 2000),
           least(greatest((it->>'qty')::int, 1), 50),
           'order', p_order_id
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) it
     where nullif(btrim(coalesce(it->>'name', '')), '') is not null;
  return jsonb_build_object('attached', true, 'opened', opened, 'session', sid, 'pending_controllers', opened);
end $$;
revoke all on function public.attach_order_to_room(text, jsonb, uuid, text) from public;
grant execute on function public.attach_order_to_room(text, jsonb, uuid, text) to anon, authenticated;
