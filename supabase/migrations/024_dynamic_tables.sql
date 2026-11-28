-- 024 (M11): dynamic tables. The admin adds / archives / restores tables; nothing is ever deleted, so past
-- sales, tickets and receipts keep their table number. Cashiers can open and settle a table, or cancel it
-- WITHOUT payment, but only with a mandatory reason (stored on the ticket, written to ops_audit, listed in reports).
-- Replaces the hard-coded 1..15 in create_sale, open_table_tab and attach_order_to_table.
-- Safe to re-run.

create table if not exists public.dining_tables (
  no          smallint primary key check (no between 1 and 999),
  active      boolean not null default true,
  archived_at timestamptz
);
insert into public.dining_tables (no) select g from generate_series(1, 15) g on conflict do nothing;
alter table public.dining_tables enable row level security;
drop policy if exists "dining_tables read" on public.dining_tables;
create policy "dining_tables read" on public.dining_tables for select to authenticated using (public.is_staff());
grant select on public.dining_tables to authenticated;
revoke insert, update, delete, truncate on public.dining_tables from anon, authenticated;

create or replace function public.table_active(p_no int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dining_tables where no = p_no and active)
$$;
revoke all on function public.table_active(int) from public, anon;
grant execute on function public.table_active(int) to authenticated;

-- ticket numbers are no longer capped at 15; the tables list decides what is valid
alter table public.table_tabs drop constraint if exists table_tabs_table_no_check;
alter table public.table_tabs add constraint table_tabs_table_no_check check (table_no between 1 and 999);
alter table public.table_tabs add column if not exists cancelled boolean not null default false;
alter table public.table_tabs add column if not exists cancel_reason text;

-- ---------- admin: add / archive / restore ----------
create or replace function public.add_table(p_no smallint default null) returns smallint
language plpgsql security definer set search_path = public as $$
declare n smallint;
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  n := coalesce(p_no, (select coalesce(max(no), 0) + 1 from dining_tables)::smallint);
  if n < 1 or n > 999 then raise exception 'table number 1 to 999'; end if;
  if exists (select 1 from dining_tables where no = n and active) then raise exception 'table already exists'; end if;
  if exists (select 1 from dining_tables where no = n and not active) then raise exception 'table is archived, restore it'; end if;
  insert into dining_tables (no) values (n);
  perform public.ops_log('table_add', jsonb_build_object('table', n));
  return n;
end $$;
revoke all on function public.add_table(smallint) from public, anon;
grant execute on function public.add_table(smallint) to authenticated;

create or replace function public.archive_table(p_no smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if exists (select 1 from table_tabs where table_no = p_no and closed_at is null) then raise exception 'close the open account first'; end if;
  update dining_tables set active = false, archived_at = now() where no = p_no and active;
  if not found then raise exception 'table not active'; end if;
  perform public.ops_log('table_archive', jsonb_build_object('table', p_no));
end $$;
revoke all on function public.archive_table(smallint) from public, anon;
grant execute on function public.archive_table(smallint) to authenticated;

create or replace function public.restore_table(p_no smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  update dining_tables set active = true, archived_at = null where no = p_no and not active;
  if not found then raise exception 'table not archived'; end if;
  perform public.ops_log('table_restore', jsonb_build_object('table', p_no));
end $$;
revoke all on function public.restore_table(smallint) from public, anon;
grant execute on function public.restore_table(smallint) to authenticated;

-- ---------- cashier or admin: cancel an open table WITHOUT payment, reason required ----------
create or replace function public.cancel_table_tab(p_tab uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare t record; r text := left(btrim(coalesce(p_reason, '')), 120); lost int;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(r) < 2 then raise exception 'reason required'; end if;
  select * into t from table_tabs where id = p_tab and closed_at is null;
  if t.id is null then raise exception 'table not open'; end if;
  select coalesce(sum(price * qty), 0) into lost from table_tab_items where tab_id = p_tab and voided_at is null;
  update table_tabs set closed_at = now(), closed_by = coalesce(auth.jwt()->>'email', 'staff'), cancelled = true, cancel_reason = r where id = p_tab;
  perform public.ops_log('table_cancel', jsonb_build_object('table', t.table_no, 'reason', r, 'unpaid_total', lost));
end $$;
revoke all on function public.cancel_table_tab(uuid, text) from public, anon;
grant execute on function public.cancel_table_tab(uuid, text) to authenticated;

-- admin report: tables closed without payment in a business-day range
create or replace function public.cancelled_tabs(p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'bad range'; end if;
  return coalesce((select jsonb_agg(x order by x->>'closed_at' desc) from (
    select jsonb_build_object('table_no', t.table_no, 'customer', t.customer_name, 'opened_at', t.opened_at, 'closed_at', t.closed_at,
             'closed_by', t.closed_by, 'reason', t.cancel_reason,
             'unpaid_total', coalesce((select sum(i.price * i.qty) from table_tab_items i where i.tab_id = t.id and i.voided_at is null), 0)) x
      from table_tabs t where t.cancelled and public.biz_day(t.closed_at) between p_from and p_to) q), '[]'::jsonb);
end $$;
revoke all on function public.cancelled_tabs(date, date) from public, anon;
grant execute on function public.cancelled_tabs(date, date) to authenticated;

-- ---------- functions that had the 1..15 limit (bodies copied from 018 / 021, only the table check changed) ----------
create or replace function public.create_sale(p_op uuid, p_kind text, p_label text, p_items jsonb, p_disc_kind text, p_disc_val numeric, p_note text, p_customer text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare sid smallint; nid bigint; it jsonb; n int; base int := 0; disc int := 0; m record; nm text; pr int; q int; sz smallint;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_op is not null then select id into nid from sales where op_id = p_op; if nid is not null then return nid; end if; end if;
  if p_kind not in ('takeaway','table') then raise exception 'bad kind'; end if;
  if p_kind = 'table' and (coalesce(p_label, '') !~ '^[0-9]{1,3}$' or not public.table_active(p_label::int)) then raise exception 'table not available'; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1;
  if sid is null then raise exception 'no open shift'; end if;
  select count(*) into n from jsonb_array_elements(coalesce(p_items, '[]'::jsonb));
  if n < 1 or n > 40 then raise exception 'items 1 to 40'; end if;
  insert into sales (shift_id, actor, kind, label, customer_name, total, note, op_id)
    values (sid, auth.jwt()->>'email', p_kind, left(btrim(coalesce(p_label, '')), 40), nullif(left(btrim(coalesce(p_customer, '')), 40), ''), 0, left(btrim(coalesce(p_note, '')), 120), p_op) returning id into nid;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int; if q is null or q < 1 or q > 50 then raise exception 'bad quantity'; end if;
    if it ? 'menu_item_id' and (it->>'menu_item_id') is not null then
      select * into m from menu_items where id = (it->>'menu_item_id')::bigint;
      if m.id is null or m.hidden or cardinality(m.prices) = 0 then raise exception 'unknown menu item'; end if;
      sz := nullif(it->>'size_idx', '')::smallint;
      if sz is null and cardinality(m.prices) > 1 then raise exception 'size required'; end if;
      if sz is not null and (sz < 1 or sz > cardinality(m.prices)) then raise exception 'bad size'; end if;
      nm := m.name || case when cardinality(m.prices) > 1 then ' (' || sz || ')' else '' end;
      pr := m.prices[coalesce(sz, 1)];
      insert into sale_items (sale_id, name, menu_item_id, size_idx, price, qty) values (nid, left(nm, 60), m.id, sz, pr, q);
    else
      if not public.staff_can('add_items') then raise exception 'not authorized' using errcode = '42501'; end if;
      nm := left(btrim(coalesce(it->>'name', '')), 60); pr := (it->>'price')::int;
      if length(nm) < 1 or pr is null or pr < 0 or pr > 2000 then raise exception 'bad custom item'; end if;
      insert into sale_items (sale_id, name, price, qty) values (nid, nm, pr, q);
    end if;
    base := base + pr * q;
  end loop;
  disc := case when p_disc_kind = 'percent' then round(base * least(greatest(coalesce(p_disc_val, 0), 0), 100) / 100.0)
               when p_disc_kind = 'amount' then least(greatest(coalesce(p_disc_val, 0), 0), base) else 0 end;
  update sales set total = base - disc, discount_amount = disc where id = nid;
  perform ops_log('sale', jsonb_build_object('id', nid, 'shift', sid, 'total', base - disc, 'kind', p_kind));
  return nid;
end $$;
revoke all on function public.create_sale(uuid, text, text, jsonb, text, numeric, text, text) from public, anon;
grant execute on function public.create_sale(uuid, text, text, jsonb, text, numeric, text, text) to authenticated;

create or replace function public.open_table_tab(p_table smallint, p_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_table is null or not public.table_active(p_table) then raise exception 'table not available'; end if;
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

create or replace function public.attach_order_to_table(p_num text, p_items jsonb, p_order_id uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare tid uuid; n int; opened boolean := false; auto boolean; tno smallint;
begin
  if p_secret is null or not exists (
       select 1 from app_secrets
        where name = 'room_attach' and hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if coalesce(p_num, '') !~ '^[0-9]{1,3}$' then return jsonb_build_object('attached', false, 'reason', 'table'); end if;
  tno := p_num::smallint;
  if not public.table_active(tno) then return jsonb_build_object('attached', false, 'reason', 'table'); end if;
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

