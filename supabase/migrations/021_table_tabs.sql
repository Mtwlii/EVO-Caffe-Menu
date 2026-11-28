-- 021 (M7): table tickets + auto-open from a customer menu order.
-- 1) table_tabs: one open ticket per table (1..15). An order from the menu for
--    "طاولة 3" opens table 3 if it is free and lands on its ticket automatically.
-- 2) attach_order_to_room: now OPENS the room session when the room is free
--    (2 controllers by default) instead of dropping the order.
-- Both auto-opens can be switched off with app_settings.config.auto_open_from_orders = false.
-- Staff close a table ticket -> it becomes a normal sale (kind 'table', label = the number).
-- Safe to re-run.
--
-- The attach functions check the same server secret as rooms (app_secrets name 'room_attach').
-- It must exist in the project; to (re)create it after changing the bot token, run:
--   insert into public.app_secrets (name, hash) values ('room_attach',
--     encode(sha256(convert_to(encode(sha256(convert_to('room-attach|' || '<BOT_TOKEN>', 'utf8')), 'hex'), 'utf8')), 'hex'))
--     on conflict (name) do update set hash = excluded.hash;

create table if not exists public.table_tabs (
  id            uuid primary key default gen_random_uuid(),
  table_no      smallint not null check (table_no between 1 and 15),
  customer_name text,
  opened_at     timestamptz not null default now(),
  opened_by     text not null default 'staff',
  closed_at     timestamptz,
  closed_by     text,
  sale_id       bigint references public.sales(id) on delete set null,
  note          text not null default ''
);
create unique index if not exists table_tabs_one_open on public.table_tabs (table_no) where closed_at is null;
create index if not exists table_tabs_open_idx on public.table_tabs (closed_at);

create table if not exists public.table_tab_items (
  id          bigint generated always as identity primary key,
  tab_id      uuid not null references public.table_tabs(id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 60),
  price       smallint not null check (price between 0 and 2000),
  qty         smallint not null default 1 check (qty between 1 and 50),
  source      text not null default 'manual' check (source in ('manual','order')),
  order_id    uuid,
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  void_reason text,
  voided_by   text
);
create index if not exists table_tab_items_tab on public.table_tab_items (tab_id);

alter table public.table_tabs enable row level security;
alter table public.table_tab_items enable row level security;
drop policy if exists "table_tabs read" on public.table_tabs;
drop policy if exists "table_tab_items read" on public.table_tab_items;
create policy "table_tabs read" on public.table_tabs for select to authenticated using (public.is_staff());
create policy "table_tab_items read" on public.table_tab_items for select to authenticated using (public.is_staff());
grant select on public.table_tabs, public.table_tab_items to authenticated;
revoke insert, update, delete, truncate on public.table_tabs, public.table_tab_items from anon, authenticated;

-- ---------- open (or reuse) a table ticket (staff) ----------
create or replace function public.open_table_tab(p_table smallint, p_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_table is null or p_table not between 1 and 15 then raise exception 'table 1 to 15'; end if;
  select id into tid from table_tabs where table_no = p_table and closed_at is null;
  if tid is not null then
    if nullif(btrim(coalesce(p_name, '')), '') is not null then
      update table_tabs set customer_name = left(btrim(p_name), 40) where id = tid;
    end if;
    return tid;
  end if;
  insert into table_tabs (table_no, customer_name, opened_by)
    values (p_table, nullif(left(btrim(coalesce(p_name, '')), 40), ''), coalesce(auth.jwt()->>'email', 'staff'))
    returning id into tid;
  perform public.ops_log('table_open', jsonb_build_object('table', p_table));
  return tid;
end $$;
revoke all on function public.open_table_tab(smallint, text) from public, anon;
grant execute on function public.open_table_tab(smallint, text) to authenticated;

-- ---------- staff add / void an item on an open table ----------
create or replace function public.add_table_item(p_tab uuid, p_name text, p_price int, p_qty smallint)
returns bigint language plpgsql security definer set search_path = public as $$
declare iid bigint; nm text;
begin
  if not public.staff_can('add_items') then raise exception 'not authorized' using errcode = '42501'; end if;
  if not exists (select 1 from table_tabs where id = p_tab and closed_at is null) then raise exception 'table not open'; end if;
  nm := left(btrim(coalesce(p_name, '')), 60);
  if length(nm) < 1 or p_price is null or p_price < 0 or p_price > 2000 or p_qty is null or p_qty < 1 or p_qty > 50 then
    raise exception 'bad item';
  end if;
  insert into table_tab_items (tab_id, name, price, qty) values (p_tab, nm, p_price, p_qty) returning id into iid;
  return iid;
end $$;
revoke all on function public.add_table_item(uuid, text, int, smallint) from public, anon;
grant execute on function public.add_table_item(uuid, text, int, smallint) to authenticated;

create or replace function public.void_table_item(p_item_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare r text := left(btrim(coalesce(p_reason, '')), 120);
begin
  if not public.staff_can('void') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(r) < 2 then raise exception 'reason required'; end if;
  update table_tab_items i set voided_at = now(), void_reason = r, voided_by = coalesce(auth.jwt()->>'email', 'staff')
    from table_tabs t
   where i.id = p_item_id and t.id = i.tab_id and t.closed_at is null and i.voided_at is null;
  if not found then raise exception 'item not open'; end if;
end $$;
revoke all on function public.void_table_item(bigint, text) from public, anon;
grant execute on function public.void_table_item(bigint, text) to authenticated;

-- ---------- close a table ticket -> a normal sale ----------
create or replace function public.close_table_tab(p_tab uuid, p_disc_kind text default null, p_disc_val numeric default 0, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare t record; items jsonb; nid bigint;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into t from table_tabs where id = p_tab and closed_at is null;
  if t.id is null then raise exception 'table not open'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'price', price, 'qty', qty) order by id), '[]'::jsonb)
    into items from table_tab_items where tab_id = p_tab and voided_at is null;
  if jsonb_array_length(items) = 0 then raise exception 'table has no items'; end if;
  nid := public.create_sale(null, 'table', t.table_no::text, items, p_disc_kind, p_disc_val, p_note, t.customer_name);
  update table_tabs set closed_at = now(), closed_by = coalesce(auth.jwt()->>'email', 'staff'), sale_id = nid where id = p_tab;
  perform public.ops_log('table_close', jsonb_build_object('table', t.table_no, 'sale', nid));
  return (select jsonb_build_object('sale_id', id, 'table', label, 'total', total, 'discount', discount_amount,
                                    'customer', customer_name, 'at', at)
            from sales where id = nid);
end $$;
revoke all on function public.close_table_tab(uuid, text, numeric, text) from public, anon;
grant execute on function public.close_table_tab(uuid, text, numeric, text) to authenticated;

-- ---------- an app order for a table: open it if free, then attach ----------
create or replace function public.attach_order_to_table(p_num text, p_items jsonb, p_order_id uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare tid uuid; n int; opened boolean := false; auto boolean; tno smallint;
begin
  if p_secret is null or not exists (
       select 1 from app_secrets
        where name = 'room_attach' and hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if coalesce(p_num, '') !~ '^[0-9]{1,2}$' then return jsonb_build_object('attached', false, 'reason', 'table'); end if;
  tno := p_num::smallint;
  if tno not between 1 and 15 then return jsonb_build_object('attached', false, 'reason', 'table'); end if;
  select count(*) into n from jsonb_array_elements(coalesce(p_items, '[]'::jsonb));
  if n < 1 or n > 40 then raise exception 'items 1 to 40'; end if;
  select coalesce((select (value->>'auto_open_from_orders')::boolean from app_settings where key = 'config'), true) into auto;
  select id into tid from table_tabs where table_no = tno and closed_at is null;
  if tid is null then
    if not auto then return jsonb_build_object('attached', false, 'reason', 'closed'); end if;
    begin
      insert into table_tabs (table_no, opened_by) values (tno, 'app') returning id into tid;
      opened := true;
    exception when unique_violation then
      select id into tid from table_tabs where table_no = tno and closed_at is null;
    end;
  end if;
  if tid is null then return jsonb_build_object('attached', false, 'reason', 'closed'); end if;
  insert into table_tab_items (tab_id, name, price, qty, source, order_id)
    select tid,
           left(coalesce(it->>'name', ''), 60),
           least(greatest((it->>'price')::int, 0), 2000),
           least(greatest((it->>'qty')::int, 1), 50),
           'order', p_order_id
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) it
     where nullif(btrim(coalesce(it->>'name', '')), '') is not null;
  if opened then perform public.ops_log('table_open_app', jsonb_build_object('table', tno)); end if;
  return jsonb_build_object('attached', true, 'opened', opened, 'table', tno, 'tab', tid);
end $$;
revoke all on function public.attach_order_to_table(text, jsonb, uuid, text) from public;
grant execute on function public.attach_order_to_table(text, jsonb, uuid, text) to anon, authenticated;

-- ---------- rooms: open the session when the room is free, then attach ----------
drop function if exists public.attach_order_to_room(text, jsonb, uuid, text);
create function public.attach_order_to_room(p_code text, p_items jsonb, p_order_id uuid, p_secret text)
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
      sid := public.start_room_session(rid, 2::smallint);   -- 2 controllers by default; staff can switch
      opened := true;
    exception when others then
      select s.id into sid from room_sessions s where s.room_id = rid and s.ended_at is null limit 1;
    end;
    if sid is null then return jsonb_build_object('attached', false, 'reason', 'room'); end if;
    if opened then perform public.ops_log('room_open_app', jsonb_build_object('room', rid)); end if;
  end if;
  insert into session_items (session_id, name, price, qty, source, order_id)
    select sid,
           left(coalesce(it->>'name', ''), 60),
           least(greatest((it->>'price')::int, 0), 2000),
           least(greatest((it->>'qty')::int, 1), 50),
           'order', p_order_id
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) it
     where nullif(btrim(coalesce(it->>'name', '')), '') is not null;
  return jsonb_build_object('attached', true, 'opened', opened, 'session', sid);
end $$;
revoke all on function public.attach_order_to_room(text, jsonb, uuid, text) from public;
grant execute on function public.attach_order_to_room(text, jsonb, uuid, text) to anon, authenticated;
