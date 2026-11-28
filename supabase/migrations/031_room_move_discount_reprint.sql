-- 031 (M17): (0) new cashier permission keys reprint, move, cancel, charge, discount (all ON unless the admin switches them off); (1) discount on a room bill now applies to the PS TIME only, not the items (owner 29923127);
-- (2) move a running session to another FREE room (the old software's shuffle button); (3) cashier permission key `reprint`.
-- Needs 011 (session_time_cost), 017 (close_room_session, set_cashier_perms), 024/025 (rooms.active). Safe to re-run.

-- ---- move: each segment remembers where it was billed ----
alter table public.room_session_segments add column if not exists room_id integer;
alter table public.room_session_segments add column if not exists room_type text;   -- null = the session's own room/type

-- frozen rate: every new segment stores the hourly rate of its own tier at the moment it starts, so later rate edits do not
-- change old receipts and a receipt never has to guess the rate back from a rounded amount. Old segments keep null (= current rates).
alter table public.room_session_segments add column if not exists rate numeric;
create or replace function public.segment_freeze_rate() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.rate is null then
    select hourly_price into new.rate from room_rates
     where room_type = coalesce(new.room_type, (select room_type from room_sessions where id = new.session_id))
       and controllers = new.controllers and vip = coalesce(new.vip, false);
  end if;
  return new;
end $$;
drop trigger if exists segment_freeze_rate on public.room_session_segments;
create trigger segment_freeze_rate before insert on public.room_session_segments for each row execute function public.segment_freeze_rate();

-- time cost: a segment is billed at ITS room type (null = the session's type), so a move to another device type
-- keeps the time already spent at the old room's rate and bills the rest at the new one.
create or replace function public.session_time_cost(p_sid uuid, p_until timestamptz default now())
returns numeric language plpgsql stable security definer set search_path = public as $$
declare rtype text; r record; ec smallint; ev boolean; first boolean := true; prev_rp boolean := false; cost numeric := 0; mins numeric;
begin
  select room_type into rtype from room_sessions where id = p_sid;
  for r in select * from room_session_segments where session_id = p_sid order by id desc loop
    if first then ec := r.controllers; ev := r.vip; first := false;
    elsif not prev_rp then ec := r.controllers; ev := r.vip; end if;
    mins := greatest(0, extract(epoch from (coalesce(r.ended_at, p_until) - r.started_at)) / 60.0);
    cost := cost + mins / 60.0 * coalesce(case when r.rate is not null and ec = r.controllers and ev = r.vip then r.rate end,
              (select hourly_price from room_rates where room_type = coalesce(r.room_type, rtype) and controllers = ec and vip = ev), 0);
    prev_rp := r.reprices_prior;
  end loop;
  return cost;
end $$;
revoke all on function public.session_time_cost(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.move_room_session(p_session_id uuid, p_to_room int) returns void
language plpgsql security definer set search_path = public as $$
declare s record; t record; c smallint; v boolean; has_open boolean; tb int; ta int;
begin
  if not public.staff_can('move') then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into s from room_sessions where id = p_session_id and ended_at is null for update;
  if s.id is null then raise exception 'session not open'; end if;
  select id, name, room_type into t from rooms where id = p_to_room and active;
  if t.id is null then raise exception 'room not available'; end if;
  if t.id = s.room_id then raise exception 'same room'; end if;
  if exists (select 1 from room_sessions where room_id = p_to_room and ended_at is null) then raise exception 'room is busy'; end if;
  tb := public.session_total_now(p_session_id);
  update room_session_segments set room_id = s.room_id, room_type = s.room_type where session_id = p_session_id and room_id is null;
  select controllers, vip, true into c, v, has_open from room_session_segments where session_id = p_session_id and ended_at is null;
  if has_open then
    update room_session_segments set ended_at = now() where session_id = p_session_id and ended_at is null;
    insert into room_session_segments (session_id, controllers, vip, reprices_prior, room_id, room_type)
      values (p_session_id, c, coalesce(v, false), false, p_to_room, t.room_type);
  end if;
  update room_sessions set room_id = p_to_room, room_type = t.room_type where id = p_session_id;
  ta := public.session_total_now(p_session_id);
  perform audit_log(p_session_id, 'move', jsonb_build_object('from_room', s.room_id, 'to_room', p_to_room, 'from_type', s.room_type, 'to_type', t.room_type,
    'total_before', tb, 'total_after', ta, 'mode', 'from_now'));
  perform public.ops_log('room_move', jsonb_build_object('session', p_session_id, 'from', s.room_id, 'to', p_to_room));
end $$;
revoke all on function public.move_room_session(uuid, int) from public, anon;
grant execute on function public.move_room_session(uuid, int) to authenticated;

-- ---- discount on the PS time only (service stays on what is left: time + items - discount) ----
create or replace function public.close_room_session(
  p_session_id uuid,
  p_discount_kind text default null, p_discount_value numeric default 0,
  p_service_kind text default null, p_service_value numeric default 0,
  p_ended_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_end timestamptz; t_cost int; i_cost int; mins int; rtype text; disc int; serv int; base int;
begin
  if not public.staff_can('close') then raise exception 'not authorized' using errcode = '42501'; end if;
  v_end := least(now(), greatest(coalesce(p_ended_at, now()),
             coalesce((select max(started_at) from room_session_segments where session_id = p_session_id), now())));
  update room_session_segments set ended_at = v_end where session_id = p_session_id and ended_at is null;
  select room_type into rtype from room_sessions where id = p_session_id and ended_at is null;
  if rtype is null then raise exception 'session not open'; end if;
  if p_discount_kind is not null and coalesce(p_discount_value, 0) > 0 and not public.staff_can('discount') then raise exception 'not authorized' using errcode = '42501'; end if;
  select coalesce(sum(extract(epoch from (ended_at - started_at)) / 60), 0)::int into mins from room_session_segments where session_id = p_session_id;
  t_cost := round(public.session_time_cost(p_session_id, v_end))::int;
  select coalesce(sum(price * qty), 0)::int into i_cost from session_items where session_id = p_session_id and voided_at is null;
  base := t_cost + i_cost;
  disc := case when p_discount_kind = 'percent' then round(t_cost * least(greatest(coalesce(p_discount_value,0),0),100) / 100.0)
               when p_discount_kind = 'amount'  then least(greatest(coalesce(p_discount_value,0),0), t_cost) else 0 end;
  serv := case when p_service_kind = 'percent' then round((base - disc) * least(greatest(coalesce(p_service_value,0),0),100) / 100.0)
               when p_service_kind = 'amount'  then greatest(coalesce(p_service_value,0),0) else 0 end;
  update room_sessions
     set ended_at = v_end, time_amount = t_cost, items_amount = i_cost,
         discount_amount = disc, service_amount = serv, amount = base - disc + serv,
         closed_by = auth.jwt()->>'email',
         shift_id = (select id from shifts where closed_at is null order by id desc limit 1)
   where id = p_session_id;
  return jsonb_build_object('minutes', mins, 'time_amount', t_cost, 'items_amount', i_cost,
    'discount_amount', disc, 'service_amount', serv, 'total', base - disc + serv,
    'deposit', (select deposit_amount from room_sessions where id = p_session_id),
    'remaining', base - disc + serv - (select deposit_amount from room_sessions where id = p_session_id));
end $$;
revoke all on function public.close_room_session(uuid, text, numeric, text, numeric, timestamptz) from public, anon;
grant execute on function public.close_room_session(uuid, text, numeric, text, numeric, timestamptz) to authenticated;

-- ---- finer permission keys on functions that already exist (their bodies are kept, only the check changes) ----
do $$
declare r record; def text;
  m jsonb := '{"cancel_table_tab":["sale","cancel"],"cancel_room_session":["close","cancel"],"add_session_charge":["add_items","charge"],"add_table_charge":["add_items","charge"]}';
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and m ? p.proname loop
    def := pg_get_functiondef(r.oid);
    if position(format('staff_can(%L)', m->r.proname->>0) in def) > 0 then
      execute replace(def, format('staff_can(%L)', m->r.proname->>0), format('staff_can(%L)', m->r.proname->>1));
    end if;
  end loop;
end $$;

-- ---- OFF-by-default permissions (owner 29929216: heavy settings are admin-only unless the admin switches them on) ----
-- staff_can() treats an unset key as ON; staff_can_opt() treats an unset key as OFF. Admin always passes.
create or replace function public.staff_can_opt(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (public.is_staff() and coalesce(
    (select (value->'cashier_perms'->>p)::boolean from app_settings where key = 'config'), false))
$$;
revoke all on function public.staff_can_opt(text) from public, anon;
grant execute on function public.staff_can_opt(text) to authenticated;

create or replace function public.set_cashier_perms(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; clean jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  foreach k in array array['start','pause','tier','vip','void','add_items','deposit','carry_over','close','shift','attendance','expense','advance','stock_move','stock_count','sale',
                           'reprint','move','cancel','charge','discount','menu_edit','menu_delete','stock_edit'] loop
    if p ? k then clean := clean || jsonb_build_object(k, (p->>k)::boolean); end if;
  end loop;
  update app_settings set value = jsonb_set(value, '{cashier_perms}', clean, true), updated_at = now() where key = 'config';
end $$;

-- menu: everyone reads (customer menu); writes need the admin or the cashier keys menu_edit / menu_delete
drop policy if exists "menu cat admin" on public.menu_categories;
drop policy if exists "menu item admin" on public.menu_items;
drop policy if exists "menu cat write" on public.menu_categories; drop policy if exists "menu cat update" on public.menu_categories; drop policy if exists "menu cat delete" on public.menu_categories;
drop policy if exists "menu item write" on public.menu_items; drop policy if exists "menu item update" on public.menu_items; drop policy if exists "menu item delete" on public.menu_items;
create policy "menu cat write" on public.menu_categories for insert to authenticated with check (public.staff_can_opt('menu_edit'));
create policy "menu cat update" on public.menu_categories for update to authenticated using (public.staff_can_opt('menu_edit')) with check (public.staff_can_opt('menu_edit'));
create policy "menu cat delete" on public.menu_categories for delete to authenticated using (public.staff_can_opt('menu_delete'));
create policy "menu item write" on public.menu_items for insert to authenticated with check (public.staff_can_opt('menu_edit'));
create policy "menu item update" on public.menu_items for update to authenticated using (public.staff_can_opt('menu_edit')) with check (public.staff_can_opt('menu_edit'));
create policy "menu item delete" on public.menu_items for delete to authenticated using (public.staff_can_opt('menu_delete'));

-- stock items: cashier with stock_edit may add/rename/archive and set unit + minimum level. Cost, recipes and quantities stay admin-only
-- (a cashier save keeps the stored cost; a new item from a cashier starts at cost 0).
create or replace function public.stock_item_save(p_id bigint, p_name text, p_unit text, p_min numeric, p_active boolean default true, p_cost numeric default 0) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint; adm boolean := public.is_admin();
begin
  if not public.staff_can_opt('stock_edit') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_name, ''))) < 1 then raise exception 'name required'; end if;
  if p_cost is null or p_cost < 0 or p_cost > 1000000 then raise exception 'bad cost'; end if;
  if p_id is null then
    insert into stock_items (name, unit, min_level, cost) values (btrim(p_name), coalesce(nullif(btrim(p_unit), ''), 'قطعة'), greatest(coalesce(p_min, 0), 0), case when adm then p_cost else 0 end) returning id into nid;
  else
    update stock_items set name = btrim(p_name), unit = coalesce(nullif(btrim(p_unit), ''), unit), min_level = greatest(coalesce(p_min, 0), 0), active = coalesce(p_active, true),
           cost = case when adm then p_cost else cost end where id = p_id returning id into nid;
    if nid is null then raise exception 'not found'; end if;
  end if;
  perform ops_log('stock_item', jsonb_build_object('id', nid, 'name', btrim(p_name), 'min', p_min, 'active', p_active, 'by_admin', adm));
  return nid;
end $$;

-- stock_list: the minimum level is visible to a cashier who may edit stock items (quantities and costs stay admin-only)
create or replace function public.stock_list() returns table (id bigint, name text, unit text, qty numeric, min_level numeric, cost numeric, active boolean, low boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not authorized' using errcode = '42501'; end if;
  return query select s.id, s.name, s.unit,
    case when public.is_admin() then s.qty end, case when public.is_admin() or public.staff_can_opt('stock_edit') then s.min_level end, case when public.is_admin() then s.cost end,
    s.active, (s.min_level > 0 and s.qty <= s.min_level) from stock_items s order by s.name;
end $$;
